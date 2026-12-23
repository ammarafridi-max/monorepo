import Container from '@travel-suite/frontend-shared/components/shared/layout/Container';
import FaqAccordion from '@travel-suite/frontend-shared/components/ui/v1/FaqAccordion';
import PrimarySection from '@travel-suite/frontend-shared/components/shared/layout/PrimarySection';
import PageHero from '@travel-suite/frontend-shared/components/sections/v1/PageHero';
import SectionTitle from '@travel-suite/frontend-shared/components/shared/layout/SectionTitle';
import { faqGroups, formatFaqArray } from '@/data/faqs';
import { buildMetadata } from '@/lib/schema';
import {
  buildFAQPage,
  buildGraph,
  buildOrganization,
  buildWebPage,
  buildWebsite,
} from '@/lib/schema';

export const faqPageData = {
  meta: {
    title: 'Dummy Ticket FAQ | Validity, Verification and Pricing',
    description:
      'Get clear answers to common questions about dummy ticket validity, verification, delivery time, refunds, and visa document usage.',
    canonical: 'https://www.dummyticket365.com/faq',
  },
  breadcrumb: [
    { label: 'Home', path: '/' },
    { label: 'FAQs', path: '/faq' },
  ],
  sections: {
    hero: {
      title: 'Dummy Ticket FAQs',
      subtitle:
        'Our FAQs section answers the most common questions about dummy tickets, including validity, usage, and verification. It’s designed to give you clear, quick, and reliable information so you can proceed with confidence.',
    },
  },
};

export const metadata = buildMetadata(faqPageData.meta);

export default function Page() {
  const groups = faqGroups.map((group) => ({
    title: group.title,
    faqs: formatFaqArray(group.faqs, 'dummy ticket'),
  }));
  const faqs = groups.flatMap((group) => group.faqs);
  const graph = buildGraph([
    buildOrganization(),
    buildWebsite(),
    buildWebPage(faqPageData.meta),
    buildFAQPage({
      canonical: faqPageData.meta.canonical,
      title: faqPageData.sections.hero.title,
      description: faqPageData.meta.description,
      faqs,
    }),
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
      />
      <PageHero
        paths={faqPageData?.breadcrumb}
        title={faqPageData?.sections?.hero?.title}
        subtitle={faqPageData?.sections?.hero?.subtitle}
      />
      <PrimarySection className="py-10 lg:py-15 bg-white">
        <Container>
          <div className="flex flex-col lg:max-w-240 lg:mx-auto gap-12">
            {groups.map((group) => (
              <div key={group.title} className="flex flex-col gap-5">
                <SectionTitle className="mb-1">{group.title}</SectionTitle>
                {group.faqs.map((faq) => (
                  <FaqAccordion key={faq.question} question={faq.question}>
                    {faq.answer}
                  </FaqAccordion>
                ))}
              </div>
            ))}
          </div>
        </Container>
      </PrimarySection>
    </>
  );
}
