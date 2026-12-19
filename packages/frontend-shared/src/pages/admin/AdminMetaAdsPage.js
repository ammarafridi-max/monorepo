'use client';

import AdsOverview from '../../components/admin/AdsOverview';
import MetaIcon from '../../components/admin/MetaIcon';
import MetaCampaignSettingsModal from '../../components/admin/MetaCampaignSettingsModal';

export default function AdminMetaAdsPage({ basePath = '/admin/meta-ads', ...props }) {
  return (
    <AdsOverview
      title="Meta Ads"
      platformName="Meta"
      placesName="Facebook and Instagram"
      reportsName="Meta Ads Manager"
      icon={MetaIcon}
      settingsModal={MetaCampaignSettingsModal}
      basePath={basePath}
      {...props}
    />
  );
}
