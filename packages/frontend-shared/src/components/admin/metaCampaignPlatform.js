import MetaAdSetFields, { adSetProblem, emptyAdSetContent } from './MetaAdSetFields';
import MetaAdEditor, { emptyMetaAdContent, metaAdProblem, serializeMetaAd } from './MetaAdEditor';
import { metaMediaItem } from './adsUploads';

export const metaCampaignPlatform = {
  groupLabel: 'Ad set',
  groupsKey: 'adSets',
  campaignTargeting: false,
  newGroupContent: emptyAdSetContent,
  GroupFields: MetaAdSetFields,
  groupProblem: adSetProblem,
  newAdContent: emptyMetaAdContent,
  AdFields: MetaAdEditor,
  adProblem: metaAdProblem,
  serializeAd: serializeMetaAd,
  fromStructure: (campaign, defaults = {}) => ({
    name: campaign.name,
    status: campaign.status,
    dailyBudget: campaign.dailyBudget,
    objective: campaign.objective,
    groups: campaign.adSets.map(({ ads, destination: _destination, ...set }) => ({
      ...set,
      ads: ads.map((ad) =>
        ad.locked
          ? ad
          : { ...emptyMetaAdContent(defaults.ad), ...ad, media: ad.media.map(metaMediaItem) },
      ),
    })),
  }),
};
