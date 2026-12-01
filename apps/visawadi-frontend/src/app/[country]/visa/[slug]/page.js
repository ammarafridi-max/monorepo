import { cache } from 'react';
import { notFound } from 'next/navigation';
import { nullOn404 } from '@travel-suite/frontend-shared/services/apiClient';
import {
  getPublicVisasForResidenceApi,
  getPublicVisaForResidenceApi,
} from '@travel-suite/frontend-shared/services/apiVisa';
import {
  SITE_URL,
  buildBreadcrumbList,
  buildFAQPage,
  buildGraph,
  buildOrganization,
  buildService,
  buildWebPage,
  buildWebsite,
} from '@/lib/schema';
import VisaDetailAppPage from '@/components/app/VisaDetailAppPage';
import { LIVE_COUNTRIES, countryBySlug } from '@/config/countries';
import { WHATSAPP_URL } from '@/config/contact';
import { MORE_GUIDES_BY_VISA } from '@/config/visaGuides';
import { getBlogBySlugApi } from '@travel-suite/frontend-shared/services/apiBlog';
import { TRUST_ASSURANCES, TRUST_SUBTITLE, HERO_TRUST_ITEMS } from '@/config/trust';

export const revalidate = 300;

export async function generateStaticParams() {
  const params = [];
  for (const c of LIVE_COUNTRIES) {
    try {
      const res = await getPublicVisasForResidenceApi(c.code);
      const visas = Array.isArray(res) ? res : res?.data || [];
      for (const v of visas) if (v?.slug) params.push({ country: c.slug, slug: v.slug });
    } catch {
    }
  }
  return params;
}

const load = cache(async (countrySlug, slug) => {
  const c = countryBySlug(countrySlug);
  if (!c?.isLive) return { c: null, visa: null };
  const res = await getPublicVisaForResidenceApi(slug, c.code).catch(nullOn404);
  const visa = res?.data ?? res ?? null;
  return { c, visa };
});

async function loadMoreGuides(visaSlug) {
  const slugs = MORE_GUIDES_BY_VISA[visaSlug] || [];
  const posts = await Promise.all(
    slugs.map((s) =>
      getBlogBySlugApi(s)
        .then((res) => res?.data?.blog || res?.data || res)
        .catch(() => null),
    ),
  );
  return posts
    .filter((p) => p?.slug && p.title && p.status === 'published')
    .map((p) => ({ slug: p.slug, title: p.title }));
}

function copyFor(c, visa, slug) {
  const title = visa.metaTitle || `${visa.countryName} visa for ${c.residents}`;
  const description =
    visa.metaDescription ||
    visa.heroSubheadline ||
    `Apply for your ${visa.countryName} visa from the ${c.short} with expert help. Document review, file preparation and appointment booking.`;
  return { title, description, canonical: `${SITE_URL}/${c.slug}/visa/${visa.slug || slug}` };
}

export async function generateMetadata({ params }) {
  const { country, slug } = await params;
  const { c, visa } = await load(country, slug);
  if (!c || !visa) return { title: 'Visa Not Found', robots: { index: false, follow: false } };

  const { title, description, canonical } = copyFor(c, visa, slug);
  const image = visa.heroImageUrl || `${SITE_URL}/og-image.png`;
  return {
    title,
    description,
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: { url: canonical, title, description, images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function Page({ params }) {
  const { country, slug } = await params;
  const { c, visa } = await load(country, slug);
  if (!c || !visa) notFound();

  const { title, description, canonical } = copyFor(c, visa, slug);
  const faqs = visa.faqs || [];

  const breadcrumbPaths = [
    { label: 'Home', path: '/' },
    { label: c.short, path: `/${c.slug}` },
    { label: `${visa.countryName} Visa`, path: `/${c.slug}/visa/${visa.slug || slug}` },
  ];

  const graph = buildGraph([
    buildOrganization(),
    buildWebsite(),
    buildWebPage({ canonical, title, description }),
    buildService({
      canonical,
      name: `${visa.countryName} Visa Assistance for ${c.residents}`,
      description,
      areaServed: c.code,
      offers: visa.packages ?? [],
    }),
    ...(faqs.length > 0
      ? [buildFAQPage({ canonical, title: `${visa.countryName} Visa FAQs`, description, faqs })]
      : []),
  ]);

  return (
    <VisaDetailAppPage
      visa={visa}
      schema={graph}
      breadcrumbJsonLd={buildBreadcrumbList({ paths: breadcrumbPaths })}
      breadcrumbPaths={breadcrumbPaths}
      whatsappUrl={WHATSAPP_URL || undefined}
      trustAssurances={TRUST_ASSURANCES}
      trustSubtitle={TRUST_SUBTITLE}
      heroTrustItems={HERO_TRUST_ITEMS}
      testimonialsSubtitle="Reviews left on Trustpilot by UAE residents who applied with us, quoted as written."
      moreGuides={await loadMoreGuides(visa.slug || slug)}
    />
  );
}
