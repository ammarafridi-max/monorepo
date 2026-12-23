'use client';

import AdsCampaignEditor from '../../components/admin/AdsCampaignEditor';
import { metaCampaignPlatform } from '../../components/admin/metaCampaignPlatform';
import { prepareMetaMedia } from '../../components/admin/adsUploads';
import { sendWithUploads } from '../../components/admin/adsSaveFlow';
import {
  getMetaCampaignPerformanceApi,
  getMetaCampaignStructureApi,
  saveMetaCampaignApi,
  uploadMetaMediaApi,
} from '../../services/apiMetaAds';

const save = (campaignId, campaign) =>
  sendWithUploads({
    campaign,
    prepare: prepareMetaMedia,
    upload: uploadMetaMediaApi,
    mediaLabel: 'images and videos',
    sendingLabel: 'Saving to Meta…',
    send: (ready) => saveMetaCampaignApi(campaignId, ready),
    success: (result) => (result?.changes ? 'Saved.' : 'Nothing to save.'),
    failure: 'Meta did not accept the changes',
  });

export default function AdminMetaAdsEditCampaignPage({ basePath = '/admin/meta-ads', ...props }) {
  return (
    <AdsCampaignEditor
      platform={metaCampaignPlatform}
      backHref={basePath}
      backLabel="Meta Ads"
      loadCampaign={getMetaCampaignStructureApi}
      loadPerformance={getMetaCampaignPerformanceApi}
      onSave={save}
      {...props}
    />
  );
}
