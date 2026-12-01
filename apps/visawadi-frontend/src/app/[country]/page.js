import { notFound } from 'next/navigation';
import Container from '@travel-suite/frontend-shared/components/shared/layout/Container';
import PageHeader from '@/components/design-system/PageHeader';
import { PROSE_LINK } from '@/components/design-system/Prose';
import { Section, SectionHeading, SUBHEADING } from '@/components/design-system/Shell';
import FinalCta from '@/components/home/FinalCta';
import VisaCheckerCard from '@/components/home/VisaCheckerCard';
import DestinationGrid from '@/components/pages/DestinationGrid';
import { getPublicVisasForResidenceApi } from '@travel-suite/frontend-shared/services/apiVisa';
import {
  SITE_URL,
  buildBreadcrumbList,
  buildGraph,
  buildOrganization,
  buildService,
  buildWebPage,
  buildWebsite,
} from '@/lib/schema';
import { LIVE_COUNTRIES, countryBySlug } from '@/config/countries';
import { EMAIL, WHATSAPP_URL } from '@/config/contact';

export const revalidate = 300;

export const dynamicParams = false;

export function generateStaticParams() {
  return LIVE_COUNTRIES.map((c) => ({ country: c.slug }));
}

function metaFor(c) {
  return {
    title: `Visa Services in ${c.hub} for ${c.short} Residents`,
    description: `Visa application support filed from ${c.hub}. We review every document against current embassy requirements, prepare the file and book your appointment for ${c.residents}.`,
    canonical: `${SITE_URL}/${c.slug}`,
  };
}

export async function generateMetadata({ params }) {
  const { country } = await params;
  const c = countryBySlug(country);
  if (!c?.isLive) return { title: 'Not found', robots: { index: false, follow: false } };
  const m = metaFor(c);
  return {
    title: m.title,
    description: m.description,
    alternates: { canonical: m.canonical },
    robots: { index: true, follow: true },
    openGraph: { url: m.canonical, title: m.title, description: m.description, images: [`${SITE_URL}/og-image.png`] },
    twitter: { card: 'summary_large_image', title: m.title, description: m.description, images: [`${SITE_URL}/og-image.png`] },
  };
}

export default async function Page({ params }) {
  const { country } = await params;
  const c = countryBySlug(country);
  if (!c?.isLive) notFound();

  const res = await getPublicVisasForResidenceApi(c.code).catch(() => null);
  const visas = Array.isArray(res) ? res : res?.data || [];

  const m = metaFor(c);
  const breadcrumbPaths = [
    { label: 'Home', path: '/' },
    { label: c.short, path: `/${c.slug}` },
  ];
  const schema = buildGraph([
    buildOrganization(),
    buildWebsite(),
    buildWebPage({ canonical: m.canonical, title: m.title, description: m.description }),
    buildService({
      canonical: m.canonical,
      name: `Visa Assistance for ${c.residents}`,
      description: m.description,
      areaServed: c.code,
    }),
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildBreadcrumbList({ paths: breadcrumbPaths })) }} />

      <PageHeader
        breadcrumbPaths={breadcrumbPaths}
        title={`Visa services in ${c.hub} for `}
        titleAccent={`${c.short} residents`}
        lede={`Most refusals come from document errors that were preventable. Our specialists build your application, check every page, and file it in ${c.hub}.`}
      />

      <section className="pt-6 md:pt-10">
        <Container>
          <VisaCheckerCard heading="Do you need a visa?" />
        </Container>
      </section>

      <Section id="destinations">
        <SectionHeading
          title={`Visas we handle from the ${c.short}`}
          description={`Every package includes document review, file preparation and appointment booking at VFS Global or BLS International, with fees shown in ${c.currency} before you commit.`}
        />

        <div className="mt-5 md:mt-9">
          {visas.length ? (
            <DestinationGrid visas={visas} basePath={`/${c.slug}`} />
          ) : (
            <p className={SUBHEADING}>
              We are still preparing our {c.short} pages.{' '}
              <a href={`mailto:${EMAIL}`} className={PROSE_LINK}>
                Email us
              </a>{' '}
              and we will tell you what your application needs.
            </p>
          )}
        </div>
      </Section>

      <FinalCta
        titleLead="Not sure which one "
        titleAccent="you need?"
        text="Tell us where you are going and when. A specialist will tell you which visa fits and what your file needs, before you commit to anything."
        primary={{ label: 'Talk to us', href: '/contact' }}
        secondary={
          WHATSAPP_URL
            ? { label: 'Chat on WhatsApp', href: WHATSAPP_URL, external: true }
            : null
        }
      />
    </>
  );
}
