import { createBrandSchema } from '@travel-suite/frontend-shared/seo/schema';
import { brandSiteUrl } from '@travel-suite/frontend-shared/seo/siteUrl';
import { getBrand } from '@travel-suite/config';
import { EMAIL } from '@/config/contact';
import { TRUSTPILOT_URL } from '@/data/testimonials';

const brand = getBrand('dt365');

export const SITE_URL = brandSiteUrl(brand);

export const {
  buildOrganization,
  buildWebsite,
  buildWebPage,
  buildCollectionPage,
  buildBlog,
  buildBlogPosting,
  buildPerson,
  buildProfilePage,
  buildService,
  buildProduct,
  buildFAQPage,
  buildGraph,
  buildBreadcrumbList,
  buildMetadata,
} = createBrandSchema({
  siteUrl: SITE_URL,
  siteName: brand.name,
  logoUrl: `${SITE_URL}/logo-icon.png`,
  email: EMAIL,
  sameAs: [
    'https://www.facebook.com/dummyticket365',
    'https://www.instagram.com/dummyticket365',
    TRUSTPILOT_URL,
  ],
  address: brand.legal.postalAddress,
  contactPoint: {
    email: EMAIL,
    contactType: 'customer support',
    availableLanguage: 'English',
    hoursAvailable: 'Mo-Su 00:00-24:00',
  },
});
