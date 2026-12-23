'use client';

import AdsOverview from '../../components/admin/AdsOverview';
import GoogleAdsIcon from '../../components/admin/GoogleAdsIcon';
import GoogleCampaignSettingsModal from '../../components/admin/GoogleCampaignSettingsModal';
import { getGoogleAdsOverviewApi, googleCampaignActions } from '../../services/apiGoogleAds';

export default function AdminGoogleAdsPage({ basePath = '/admin/google-ads', ...props }) {
  return (
    <AdsOverview
      title="Google Ads"
      platformName="Google"
      placesName="Google"
      reportsName="Google Ads"
      icon={GoogleAdsIcon}
      settingsModal={GoogleCampaignSettingsModal}
      basePath={basePath}
      loadOverview={getGoogleAdsOverviewApi}
      actions={googleCampaignActions}
      {...props}
    />
  );
}
