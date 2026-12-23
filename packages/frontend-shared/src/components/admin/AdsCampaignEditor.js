'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import AdsCampaignBuilder from './AdsCampaignBuilder';

export default function AdsCampaignEditor({ platform, campaignId, loadCampaign, loadPerformance, onSave, defaults, ...props }) {
  const queryClient = useQueryClient();
  const queryKey = ['ads-campaign', platform.groupsKey, campaignId];
  const { data, error, dataUpdatedAt } = useQuery({
    queryKey,
    queryFn: () => loadCampaign(campaignId),
    retry: false,
    refetchOnWindowFocus: false,
  });

  if (!data) {
    return <p className="py-16 text-center text-sm text-gray-500">{error ? error.message : 'Loading…'}</p>;
  }

  return (
    <AdsCampaignBuilder
      key={dataUpdatedAt}
      platform={platform}
      initial={platform.fromStructure(data, defaults)}
      defaults={defaults}
      {...(loadPerformance && {
        loadPerformance: (range) => loadPerformance(campaignId, range),
        performanceKey: ['ads-performance', platform.groupsKey, campaignId],
      })}
      onSave={async (campaign) => {
        try {
          await onSave(campaignId, campaign);
        } finally {
          await queryClient.invalidateQueries({ queryKey });
        }
      }}
      {...props}
    />
  );
}
