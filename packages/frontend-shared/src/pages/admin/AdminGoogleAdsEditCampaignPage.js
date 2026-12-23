'use client';

import AdsCampaignEditor from '../../components/admin/AdsCampaignEditor';
import { googleCampaignPlatform } from '../../components/admin/googleCampaignPlatform';
import { googleCampaignTabs } from '../../components/admin/googleCampaignTabs';
import { prepareGoogleImages } from '../../components/admin/adsUploads';
import { sendWithUploads } from '../../components/admin/adsSaveFlow';
import {
  excludeGoogleSearchApi,
  getGoogleCampaignPerformanceApi,
  getGoogleCampaignStructureApi,
  getGoogleKeywordStatsApi,
  getGoogleSearchTermsApi,
  saveGoogleCampaignApi,
  uploadGoogleImageApi,
} from '../../services/apiGoogleAds';

const save = (campaignId, campaign) =>
  sendWithUploads({
    campaign,
    prepare: prepareGoogleImages,
    upload: uploadGoogleImageApi,
    mediaLabel: 'images',
    sendingLabel: 'Saving to Google…',
    send: (ready) => saveGoogleCampaignApi(campaignId, ready),
    success: (result) => (result?.changes ? 'Saved.' : 'Nothing to save.'),
    failure: 'Google did not accept the changes',
  });

export default function AdminGoogleAdsEditCampaignPage({ basePath = '/admin/google-ads', ...props }) {
  return (
    <AdsCampaignEditor
      platform={googleCampaignPlatform}
      backHref={basePath}
      backLabel="Google Ads"
      loadCampaign={getGoogleCampaignStructureApi}
      loadPerformance={getGoogleCampaignPerformanceApi}
      onSave={save}
      extraTabs={googleCampaignTabs({
        campaignId: props.campaignId,
        loadKeywordStats: getGoogleKeywordStatsApi,
        loadSearchTerms: getGoogleSearchTermsApi,
        excludeSearch: excludeGoogleSearchApi,
      })}
      {...props}
    />
  );
}
