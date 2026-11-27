import EditorialHero from '../../sections/home/EditorialHero';
import StudioPicker from '../../sections/home/StudioPicker';
import Steps from '../../sections/v4/Steps';
import HomeGallery from '../../sections/home/HomeGallery';
import HomePricing from '../../sections/home/HomePricing';
import Faq from '../../sections/v4/Faq';
import ClosingCta from '../../sections/v4/ClosingCta';
import { home } from '../../data/home';
import { hub } from '../../data/hub';
import {
  SITE_URL,
  buildMetadata,
  buildGraph,
  buildOrganization,
  buildWebsite,
  buildWebPage,
  buildFAQPage,
} from '../../lib/schema';
import { display } from '../../components/v4/font';
import './v4.css';
import './home.css';

const CANONICAL = `${SITE_URL}/`;

export const metadata = buildMetadata({
  title: hub.meta.title,
  description: hub.meta.description,
  canonical: CANONICAL,
  type: 'website',
});

export default function HomePage() {
  const schema = buildGraph([
    buildOrganization(),
    buildWebsite(),
    buildWebPage({ canonical: CANONICAL, title: hub.meta.title, description: hub.meta.description }),
    {
      '@type': 'ItemList',
      '@id': `${CANONICAL}#services`,
      name: 'Picturesk services',
      itemListElement: hub.services.items.map((s, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: s.title,
        url: `${SITE_URL}${s.learn}`,
      })),
    },
    buildFAQPage({
      canonical: CANONICAL,
      title: hub.faq.title,
      description: hub.meta.description,
      faqs: hub.faq.faqs.map((f) => ({ question: f.q, answer: f.a })),
    }),
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <main className={`pk-v4 pk-home ${display.variable}`}>
        <EditorialHero {...home.hero} />
        <StudioPicker {...home.studios} />
        <HomeGallery {...home.gallery} />
        <div className="pk-wrap pk-details-row">
          <Steps {...home.process} headingId="home-process-title" />
          <HomePricing />
        </div>
        <div className="pk-wrap pk-closing-row">
          <ClosingCta {...home.close} headingId="home-close-title" />
          <Faq title="Frequently asked questions." faqs={hub.faq.faqs} headingId="home-faq-title" />
        </div>
      </main>
    </>
  );
}
