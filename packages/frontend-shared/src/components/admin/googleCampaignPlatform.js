import AdsKeywordEditor from './AdsKeywordEditor';
import AdsAdEditor, { adContentProblem, emptyAdContent, serializeAdContent } from './AdsAdEditor';
import { googleImageItem, googleLogoItem } from './adsUploads';

function GoogleAdGroupFields({ idPrefix, group, onChange }) {
  return (
    <AdsKeywordEditor
      id={`${idPrefix}-keywords`}
      keywords={group.keywords}
      onChange={(keywords) => onChange({ keywords })}
    />
  );
}

export const googleCampaignPlatform = {
  groupLabel: 'Ad group',
  groupsKey: 'adGroups',
  campaignTargeting: true,
  newGroupContent: () => ({ keywords: [] }),
  GroupFields: GoogleAdGroupFields,
  groupProblem: (group) => (group.keywords.length ? '' : 'Add at least one keyword.'),
  newAdContent: emptyAdContent,
  AdFields: AdsAdEditor,
  adProblem: adContentProblem,
  serializeAd: serializeAdContent,
  savesAdNames: false,
  fromStructure: (campaign) => ({
    name: campaign.name,
    status: campaign.status,
    dailyBudget: campaign.dailyBudget,
    objective: campaign.objective,
    countries: campaign.countries,
    languages: campaign.languages,
    groups: campaign.adGroups.map(({ ads, ...group }) => ({
      ...group,
      ads: ads.map((ad, i) => ({
        ...ad,
        name: `Ad ${i + 1}`,
        logo: googleLogoItem(ad.logo),
        images: ad.images.map(googleImageItem),
      })),
    })),
  }),
};
