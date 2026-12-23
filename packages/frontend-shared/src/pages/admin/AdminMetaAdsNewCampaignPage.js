'use client';

import { useRouter } from 'next/navigation';
import AdsCampaignBuilder from '../../components/admin/AdsCampaignBuilder';
import { metaCampaignPlatform } from '../../components/admin/metaCampaignPlatform';
import { prepareMetaMedia } from '../../components/admin/adsUploads';
import { sendWithUploads } from '../../components/admin/adsSaveFlow';
import { createMetaCampaignApi, uploadMetaMediaApi } from '../../services/apiMetaAds';

export default function AdminMetaAdsNewCampaignPage({ basePath = '/admin/meta-ads', ...props }) {
  const router = useRouter();

  async function create(campaign) {
    const created = await sendWithUploads({
      campaign,
      prepare: prepareMetaMedia,
      upload: uploadMetaMediaApi,
      mediaLabel: 'images and videos',
      sendingLabel: 'Creating the campaign in Meta…',
      send: createMetaCampaignApi,
      success: () => 'Created and paused. Turn it on when you are ready.',
      failure: 'Meta did not accept the campaign',
    });
    if (created) router.push(basePath);
  }

  return <AdsCampaignBuilder platform={metaCampaignPlatform} backHref={basePath} backLabel="Meta Ads" onCreate={create} {...props} />;
}
