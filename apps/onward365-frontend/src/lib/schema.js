import { createBrandSchema } from '@travel-suite/frontend-shared/seo/schema';
import { brand, siteUrl, supportEmail } from '@/config';

export const SITE_URL = siteUrl;

export const {
  buildOrganization,
  buildWebsite,
  buildWebPage,
  buildService,
  buildFAQPage,
  buildGraph,
  buildMetadata,
} = createBrandSchema({
  siteUrl: SITE_URL,
  siteName: brand.name,
  logoUrl: `${SITE_URL}/logo-icon.png`,
  email: supportEmail,
  address: brand.legal.postalAddress,
});
