import ProductHero from '../../../sections/v4/ProductHero';
import Rates from '../../../sections/v4/Rates';
import Reasons from '../../../sections/v4/Reasons';
import Faq from '../../../sections/v4/Faq';
import ClosingCta from '../../../sections/v4/ClosingCta';
import { display } from '../../../components/v4/font';
import { pricingPage as page } from '../../../data/pages/pricing';
import { FUNNEL, DATING_FUNNEL, landingMetadata, landingSchema } from '../../../lib/landingPage';
import '../v4.css';

export const metadata = landingMetadata(page);

const schema = landingSchema({ ...page, productName: 'AI Headshots' });

export default function PricingPage() {
  const { hero, pricing, benefits, faq, cta } = page.sections;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <main className={`pk-v4 ${display.variable}`}>
        <ProductHero {...hero} cta="Get my headshots" href={FUNNEL} from={9} />
        <Rates
          {...pricing}
          href={FUNNEL}
          headingId="pricing-headshots-title"
          related={[
            { before: 'Buying for a profile? ', label: 'LinkedIn headshots', href: '/linkedin-headshots', after: '. Weighing up a studio? ' },
            { before: '', label: 'AI headshots vs a photographer', href: '/ai-headshots-vs-photographer', after: '. New to this? ' },
            { before: '', label: 'How the generator works', href: '/ai-headshot-generator', after: '.' },
          ]}
        />
        <Rates
          eyebrow="Dating photos"
          title="Dating photos. Three packs, one time."
          lede="Same engine, a different brief: candid photos in real places for Hinge, Tinder and Bumble. From $19, no subscription."
          cta="Get my dating photos"
          product="dating"
          href={DATING_FUNNEL}
          tone="dark"
          headingId="pricing-dating-title"
          related={[
            { before: 'New to this? ', label: 'How dating photos work', href: '/ai-dating-photos', after: '. Weighing up a photographer? ' },
            { before: '', label: 'AI dating photos vs a photographer', href: '/ai-dating-photos-vs-photographer', after: '.' },
          ]}
        />
        <Reasons {...benefits} reasons={benefits.benefits} />
        <section className="pk-wrap pk-sect">
          <Faq {...faq} split headingId="pricing-faq-title" />
        </section>
        <section className="pk-wrap pk-sect">
          <ClosingCta {...cta} cta={cta.button} href={FUNNEL} from={9} headingId="pricing-close-title" />
        </section>
      </main>
    </>
  );
}
