import Link from 'next/link';
import Container from '@travel-suite/frontend-shared/components/shared/layout/Container';
import PageHeader from '@/components/design-system/PageHeader';
import { Section, SectionHeading, SUBHEADING } from '@/components/design-system/Shell';
import VisaCheckerCard from '@/components/home/VisaCheckerCard';
import { getVisaDestinationsApi } from '@travel-suite/frontend-shared/services/apiVisaRequirements';
import {
  SITE_URL,
  buildBreadcrumbList,
  buildCollectionPage,
  buildGraph,
  buildOrganization,
  buildWebsite,
} from '@/lib/schema';

export const revalidate = 3600;

const CANONICAL = `${SITE_URL}/visa-check`;

export const metadata = {
  title: 'Visa Check for UAE Residents',
  description:
    'Check whether your passport needs a visa, an e-visa or nothing at all, for 35 destinations. Every answer carries the official source it came from and the date it was checked.',
  alternates: { canonical: CANONICAL },
  robots: { index: true, follow: true },
  openGraph: {
    url: CANONICAL,
    title: 'Visa Check for UAE Residents',
    description:
      'Check whether your passport needs a visa for 35 destinations, with the official source and the date each rule was last verified.',
    images: [`${SITE_URL}/og-image.png`],
  },
  twitter: { card: 'summary_large_image', images: [`${SITE_URL}/og-image.png`] },
};

const SCHENGEN = new Set([
  'AT', 'BE', 'BG', 'HR', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IS', 'IT',
  'LV', 'LI', 'LT', 'LU', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'CH', 'XS',
]);

const BREADCRUMB = [
  { label: 'Home', path: '/' },
  { label: 'Visa check', path: '/visa-check' },
];

function Group({ title, note, items }) {
  if (!items.length) return null;

  return (
    <Section>
      <SectionHeading title={title} description={note} />
      <ul className="mt-4 grid grid-cols-1 rounded-card border border-line bg-surface px-5 py-1 sm:grid-cols-2 sm:gap-x-8 md:mt-8 md:px-7 lg:grid-cols-3">
        {items.map((d) => (
          <li key={d.code} className="border-b border-line-soft">
            <Link
              href={`/visa-check/${d.code.toLowerCase()}`}
              className="flex min-h-[52px] items-center justify-between gap-3 text-[14.5px] font-medium text-ink transition-colors hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
            >
              <span>{d.name}</span>
              {d.isServiced ? (
                <span className="shrink-0 rounded-full bg-brand-100 px-2.5 py-1 text-[11px] font-semibold text-brand-600">
                  We file this
                </span>
              ) : (
                <span className="shrink-0 text-[11px] text-ink-body">{d.code}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export default async function VisaCheckIndexPage() {
  const list = await getVisaDestinationsApi().catch(() => []);
  const destinations = (list?.data || list || []).filter((d) => d?.code);

  const schengen = destinations.filter((d) => SCHENGEN.has(d.code));
  const others = destinations.filter((d) => !SCHENGEN.has(d.code));

  const graph = buildGraph([
    buildOrganization(),
    buildWebsite(),
    buildCollectionPage({
      canonical: CANONICAL,
      title: metadata.title,
      description: metadata.description,
      items: destinations.map((d) => ({
        url: `${SITE_URL}/visa-check/${d.code.toLowerCase()}`,
        name: `Do you need a visa for ${d.name}?`,
      })),
    }),
    buildBreadcrumbList({
      paths: BREADCRUMB,
    }),
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }} />

      <PageHeader
        breadcrumbPaths={BREADCRUMB}
        title="Does your passport "
        titleAccent="need a visa?"
        lede={`Answers for ${destinations.length} destinations, built on rules we verify against the issuing authority. Every answer shows the source it came from and the date it was last checked.`}
      />

      <section className="pt-6 md:pt-10">
        <Container>
          <VisaCheckerCard />
        </Container>
      </section>

      <Group
        title="Schengen area"
        note="One visa policy covers all of these, so the answer is the same across the bloc. Which country you apply to depends on where you will spend the most nights."
        items={schengen}
      />
      <Group
        title="Other destinations"
        note="Each of these sets its own policy, so check the one you are travelling to."
        items={others}
      />

      <Section>
        <div className="rounded-card bg-brand-100 px-5 py-6 md:px-10 md:py-9">
          <h2 className="text-lg font-semibold tracking-[-0.02em] text-ink md:text-xl">
            Where these answers come from
          </h2>
          <p className={`mt-2 max-w-[760px] ${SUBHEADING} text-ink-soft`}>
            Each destination has a curated rule listing the nationalities that travel visa-free,
            the ones that need an e-visa or travel authorisation, and the residence exceptions
            that change where you file. We record the official source and the date we last checked
            it on every page, so you can see how current an answer is before you rely on it.
          </p>
        </div>
      </Section>
    </>
  );
}
