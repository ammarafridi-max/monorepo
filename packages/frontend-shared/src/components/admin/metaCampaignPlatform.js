import MetaAdSetFields, { adSetProblem, emptyAdSetContent } from './MetaAdSetFields';
import MetaAdEditor, { emptyMetaAdContent, metaAdProblem, serializeMetaAd } from './MetaAdEditor';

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
};
