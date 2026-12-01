import Container from '@travel-suite/frontend-shared/components/shared/layout/Container';
import Accordion from '@/components/design-system/Accordion';
import PageHeader from '@/components/design-system/PageHeader';
import { faqPageFaqs } from '@/data/faqs';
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
    title: 'Visa Assistance FAQ | Common Questions Answered',
    description:
      'Clear answers on visa requirements, processing times, refusals, embassy fees and what our service covers for UAE residents.',
    canonical: 'https://www.visawadi.com/faq',
  },
  breadcrumb: [
    { label: 'Home', path: '/' },
    { label: 'FAQs', path: '/faq' },
  ],
  sections: {
    hero: {
      title: 'Frequently Asked Questions',
      subtitle:
        'Everything you need to know about applying: what documents your embassy wants, how long a decision takes, what happens after a refusal, and what our service actually covers.',
      points: ['Documents', 'Processing Times', 'Refusals', 'Fees'],
    },
  },
};

export const metadata = buildMetadata(faqPageData.meta);

export default function Page() {
  const faqs = faqPageFaqs;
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
      <PageHeader
        breadcrumbPaths={faqPageData.breadcrumb}
        title="Frequently asked "
        titleAccent="questions"
        lede={faqPageData.sections.hero.subtitle}
        containerClassName="md:max-w-[860px]"
      />

      <section className="pt-6 md:pt-10">
        <Container className="md:max-w-[860px]">
          <div className="rounded-card border border-line bg-surface px-5 py-1 md:px-7">
            {faqs.map((faq) => (
              <Accordion key={faq.question} question={faq.question}>
                {faq.answer}
              </Accordion>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
