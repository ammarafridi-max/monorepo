import { DATING_LOOKS } from '@travel-suite/picturesk-shared/catalog';
import ProductHero from '../../../sections/v4/ProductHero';
import Scenes from '../../../sections/v4/Scenes';
import Steps from '../../../sections/v4/Steps';
import Reasons from '../../../sections/v4/Reasons';
import Cases from '../../../sections/v4/Cases';
import Rates from '../../../sections/v4/Rates';
import Faq from '../../../sections/v4/Faq';
import ClosingCta from '../../../sections/v4/ClosingCta';
import TrackEvent from '../../../components/TrackEvent';
import { display } from '../../../components/v4/font';
import { EVENTS } from '../../../lib/analytics';
import { aiDatingPhotos as page } from '../../../data/pages/ai-dating-photos';
import { DATING_FUNNEL, ROOTS, landingMetadata, landingSchema } from '../../../lib/landingPage';
import '../v4.css';

export const metadata = landingMetadata(page);

const schema = landingSchema({
  ...page,
  productName: 'AI Dating Photos',
  root: ROOTS.dating,
  price: '19',
});

export default function AiDatingPhotosPage() {
  const { hero, process, scenes, pricing, benefits, useCases, faq, cta } = page.sections;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <TrackEvent event={EVENTS.LANDING_VIEW} props={{ product: 'dating' }} />
      <main className={`pk-v4 ${display.variable}`}>
        <ProductHero
          {...hero}
          cta="Get my dating photos"
          href={DATING_FUNNEL}
          from={19}
          index={DATING_LOOKS.slice(0, 5)}
          indexNote={`Five of the ${DATING_LOOKS.length} scenes in the catalogue.`}
        />
        <Scenes {...scenes} scenes={DATING_LOOKS} />
        <section className="pk-wrap pk-sect">
          <Steps {...process} headingId="dating-process-title" />
        </section>
        <Rates
          {...pricing}
          product="dating"
          href={DATING_FUNNEL}
          related={[
            { before: 'See ', label: 'every pack side by side', href: '/pricing#pricing-dating', after: ', or read ' },
            { before: '', label: 'AI dating photos vs a photographer', href: '/ai-dating-photos-vs-photographer', after: ' before you decide.' },
          ]}
        />
        <Reasons {...benefits} reasons={benefits.benefits} />
        <Cases {...useCases} cases={useCases.items} />
        <section className="pk-wrap pk-sect">
          <Faq {...faq} split headingId="dating-faq-title" />
        </section>
        <section className="pk-wrap pk-sect">
          <ClosingCta {...cta} cta={cta.button} href={DATING_FUNNEL} from={19} headingId="dating-close-title" />
        </section>
      </main>
    </>
  );
}
