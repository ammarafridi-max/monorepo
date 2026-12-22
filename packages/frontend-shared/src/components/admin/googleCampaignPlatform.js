import AdsKeywordEditor from './AdsKeywordEditor';
import AdsAdEditor, { adContentProblem, emptyAdContent, serializeAdContent } from './AdsAdEditor';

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
  groupProblem: () => '',
  newAdContent: emptyAdContent,
  AdFields: AdsAdEditor,
  adProblem: adContentProblem,
  serializeAd: serializeAdContent,
};
