import { LOOKS } from '@travel-suite/picturesk-shared/catalog';
import ProductHero from '../../../sections/v4/ProductHero';
import Showcase from '../../../sections/v4/Showcase';
import Steps from '../../../sections/v4/Steps';
import Looks from '../../../sections/v4/Looks';
import Reasons from '../../../sections/v4/Reasons';
import Cases from '../../../sections/v4/Cases';
import Rates from '../../../sections/v4/Rates';
import Quotes from '../../../sections/v4/Quotes';
import Faq from '../../../sections/v4/Faq';
import ClosingCta from '../../../sections/v4/ClosingCta';
import TrackEvent from '../../../components/TrackEvent';
import { display } from '../../../components/v4/font';
import { EVENTS } from '../../../lib/analytics';
import { homeFaq } from '../../../data/faq';
import { steps, benefits, useCases, testimonials } from '../../../data/landing';
import { aiHeadshotGenerator as page } from '../../../data/pages/ai-headshot-generator';
import {
  SITE_URL,
  buildMetadata,
  buildGraph,
  buildOrganization,
  buildWebsite,
  buildWebPage,
  buildProduct,
  buildFAQPage,
} from '../../../lib/schema';
import '../v4.css';

const TITLE = 'AI Headshot Generator | Studio Headshots from Selfies';
const DESCRIPTION =
  'Picturesk is an AI Headshot Generator that turns a few selfies into studio-quality professional headshots for LinkedIn. One price, delivered in about an hour.';
const CANONICAL = `${SITE_URL}/ai-headshot-generator`;
const FUNNEL = '/ai-headshot-generator/about';

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  canonical: CANONICAL,
  type: 'website',
});

export default function AiHeadshotGeneratorPage() {
  const schema = buildGraph([
    buildOrganization(),
    buildWebsite(),
    buildWebPage({ canonical: CANONICAL, title: TITLE, description: DESCRIPTION }),
    buildProduct({
      canonical: CANONICAL,
      name: 'AI Headshots',
      description:
        'Professional AI headshots trained on your own selfies, delivered by email in about an hour.',
      price: '9',
    }),
    buildFAQPage({
      canonical: CANONICAL,
      title: 'Picturesk FAQ',
      description: DESCRIPTION,
      faqs: homeFaq.map((f) => ({ question: f.q, answer: f.a })),
    }),
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <TrackEvent event={EVENTS.LANDING_VIEW} />
      <main className={`pk-v4 ${display.variable}`}>
        <ProductHero {...page.hero} href={FUNNEL} from={9} />
        <Showcase {...page.showcase} />
        <section className="pk-wrap pk-sect">
          <Steps {...page.process} steps={steps} headingId="headshots-process-title" />
        </section>
        <Looks {...page.looks} looks={LOOKS.filter((look) => look.image)} />
        <Reasons {...page.benefits} reasons={benefits} />
        <Cases {...page.useCases} cases={useCases} />
        <Rates
          {...page.pricing}
          href={FUNNEL}
          related={[
            { before: 'Need it for a profile? ', label: 'LinkedIn headshots', href: '/linkedin-headshots', after: '. Selling property? ' },
            { before: '', label: 'Real estate agent headshots', href: '/real-estate-agent-headshots', after: '. Comparing with a studio? ' },
            { before: '', label: 'AI headshots vs a photographer', href: '/ai-headshots-vs-photographer', after: '.' },
          ]}
        />
        <Quotes {...page.testimonials} quotes={testimonials} />
        <section className="pk-wrap pk-sect">
          <Faq {...page.faq} faqs={homeFaq} split headingId="headshots-faq-title" />
        </section>
        <section className="pk-wrap pk-sect">
          <ClosingCta {...page.cta} cta={page.cta.button} href={FUNNEL} from={9} headingId="headshots-close-title" />
        </section>
      </main>
    </>
  );
}
