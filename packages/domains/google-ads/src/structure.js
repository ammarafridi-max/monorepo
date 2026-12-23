import { fromMicros, readBidding } from './mapping.js';

const MATCH_BY_TYPE = { BROAD: 'broad', PHRASE: 'phrase', EXACT: 'exact' };
export const statusOf = (status) => (status === 'ENABLED' ? 'active' : 'paused');
export const googleStatus = (status) => (status === 'active' ? 'ENABLED' : 'PAUSED');
export const keywordKey = (k) => `${k.match}:${k.text.toLowerCase()}`;
export const sitelinkKey = (s) => `${s.text.toLowerCase()}|${s.url.replace(/\/+$/, '')}`;

export function adContentKey(ad) {
  return JSON.stringify([ad.landingPage.replace(/\/+$/, ''), ad.headlines, ad.descriptions]);
}

const IN_REVIEW = new Set(['REVIEW_IN_PROGRESS', 'UNDER_APPEAL', 'ELIGIBLE_MAY_SERVE']);

export function reviewOf(policySummary) {
  if (policySummary?.approvalStatus === 'DISAPPROVED') return 'rejected';
  if (IN_REVIEW.has(policySummary?.reviewStatus)) return 'in_review';
  return 'approved';
}

export function readRsa(row) {
  const ad = row.adGroupAd?.ad ?? {};
  const rsa = ad.responsiveSearchAd;
  if (ad.type !== 'RESPONSIVE_SEARCH_AD' || !rsa) return null;
  return {
    landingPage: ad.finalUrls?.[0] ?? '',
    headlines: (rsa.headlines ?? []).map((h) => h.text).filter(Boolean),
    descriptions: (rsa.descriptions ?? []).map((d) => d.text).filter(Boolean),
  };
}

export function groupAssetsByGroup(rows) {
  const byGroup = new Map();
  for (const row of rows) {
    const id = String(row.adGroup?.id);
    const entry = byGroup.get(id) ?? { images: new Map(), sitelinks: new Map() };
    const link = row.adGroupAsset?.resourceName;
    if (row.adGroupAsset?.fieldType === 'AD_IMAGE') {
      entry.images.set(row.asset.resourceName, { link, url: row.asset.imageAsset?.fullSize?.url ?? null });
    }
    if (row.adGroupAsset?.fieldType === 'SITELINK' && row.asset?.sitelinkAsset) {
      const sitelink = { text: row.asset.sitelinkAsset.linkText, url: row.asset.finalUrls?.[0] ?? '' };
      entry.sitelinks.set(sitelinkKey(sitelink), { link, ...sitelink });
    }
    byGroup.set(id, entry);
  }
  return byGroup;
}

export function campaignAssetsOf(rows) {
  const out = { businessName: null, logo: null };
  for (const row of rows) {
    const link = row.campaignAsset?.resourceName;
    if (row.campaignAsset?.fieldType === 'BUSINESS_NAME' && !out.businessName) {
      out.businessName = { link, text: row.asset?.textAsset?.text ?? '' };
    }
    if (row.campaignAsset?.fieldType === 'BUSINESS_LOGO' && !out.logo) {
      out.logo = { link, asset: row.asset.resourceName, url: row.asset?.imageAsset?.fullSize?.url ?? null };
    }
  }
  return out;
}

export function buildStructure({ campaignRow, targeting, groups, keywords, ads, campaignAssets, groupAssets }) {
  const c = campaignRow.campaign;
  const brand = campaignAssetsOf(campaignAssets);
  const assetsByGroup = groupAssetsByGroup(groupAssets);
  return {
    id: String(c.id),
    name: c.name,
    status: statusOf(c.status),
    objective: readBidding(c).bidding === 'clicks' ? 'traffic' : 'leads',
    dailyBudget: fromMicros(campaignRow.campaignBudget?.amountMicros) ?? 0,
    countries: targeting?.countries ?? [],
    languages: targeting?.languages ?? [],
    adGroups: groups.map((row) => {
      const id = String(row.adGroup.id);
      const assets = assetsByGroup.get(id) ?? { images: new Map(), sitelinks: new Map() };
      return {
        id,
        name: row.adGroup.name,
        status: statusOf(row.adGroup.status),
        keywords: keywords
          .filter((k) => String(k.adGroup.id) === id && MATCH_BY_TYPE[k.adGroupCriterion?.keyword?.matchType])
          .map((k) => ({ text: k.adGroupCriterion.keyword.text, match: MATCH_BY_TYPE[k.adGroupCriterion.keyword.matchType] })),
        ads: ads
          .filter((a) => String(a.adGroup.id) === id)
          .map((a, index) => {
            const content = readRsa(a);
            return {
              id: String(a.adGroupAd.ad.id),
              status: statusOf(a.adGroupAd.status),
              review: reviewOf(a.adGroupAd.policySummary),
              locked: !content,
              ...(content ?? {}),
              businessName: brand.businessName?.text ?? '',
              logo: brand.logo ? { asset: brand.logo.asset, url: brand.logo.url } : null,
              images: index === 0 ? [...assets.images].map(([asset, { url }]) => ({ asset, url })) : [],
              sitelinks: index === 0 ? [...assets.sitelinks.values()].map(({ text, url }) => ({ text, url })) : [],
            };
          }),
      };
    }),
  };
}
