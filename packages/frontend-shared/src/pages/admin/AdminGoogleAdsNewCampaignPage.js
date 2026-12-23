'use client';

import { useRouter } from 'next/navigation';
import AdsCampaignBuilder from '../../components/admin/AdsCampaignBuilder';
import { googleCampaignPlatform } from '../../components/admin/googleCampaignPlatform';
import { prepareGoogleImages } from '../../components/admin/adsUploads';
import { sendWithUploads } from '../../components/admin/adsSaveFlow';
import { createGoogleCampaignApi, uploadGoogleImageApi } from '../../services/apiGoogleAds';

export default function AdminGoogleAdsNewCampaignPage({ basePath = '/admin/google-ads', ...props }) {
  const router = useRouter();

  async function create(campaign) {
    const created = await sendWithUploads({
      campaign,
      prepare: prepareGoogleImages,
      upload: uploadGoogleImageApi,
      mediaLabel: 'images',
      sendingLabel: 'Creating the campaign in Google…',
      send: createGoogleCampaignApi,
      success: () => 'Created and paused. Turn it on when you are ready.',
      failure: 'Google did not accept the campaign',
    });
    if (created) router.push(basePath);
  }

  return <AdsCampaignBuilder platform={googleCampaignPlatform} backHref={basePath} backLabel="Google Ads" onCreate={create} {...props} />;
}
