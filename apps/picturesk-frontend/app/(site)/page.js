import { Instrument_Serif } from 'next/font/google';
import EditorialHero from '../../sections/home/EditorialHero';
import StudioPicker from '../../sections/home/StudioPicker';
import HomeProcess from '../../sections/home/HomeProcess';
import HomeGallery from '../../sections/home/HomeGallery';
import HomePricing from '../../sections/home/HomePricing';
import HomeVoices from '../../sections/home/HomeVoices';
import HomeFaq from '../../sections/home/HomeFaq';
import HomeClose from '../../sections/home/HomeClose';
import { home } from '../../data/home';
import { hub } from '../../data/hub';
import { testimonials } from '../../data/landing';
import {
  SITE_URL,
  buildMetadata,
  buildGraph,
  buildOrganization,
  buildWebsite,
  buildWebPage,
  buildFAQPage,
} from '../../lib/schema';
import './home.css';

const display = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--pk-display',
  display: 'swap',
});

const CANONICAL = `${SITE_URL}/`;

export const metadata = buildMetadata({
  title: hub.meta.title,
  description: hub.meta.description,
  canonical: CANONICAL,
  type: 'website',
});

const PRICING_PRODUCTS = home.studios.items.map((studio) => ({
  id: studio.id,
  name: studio.name,
  learn: studio.learn,
}));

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
      <main className={`pk-home ${display.variable}`}>
        <EditorialHero {...home.hero} />
        <StudioPicker {...home.studios} />
        <HomeProcess {...home.process} />
        <HomeGallery {...home.gallery} />
        <HomePricing {...home.pricing} products={PRICING_PRODUCTS} />
        <HomeVoices
          title="What people say about their set."
          lede="The test is not whether the photos look good. It is whether the people who know you think they look like you."
          voices={testimonials}
        />
        <HomeFaq title={hub.faq.title} lede={hub.faq.lede} faqs={hub.faq.faqs} />
        <HomeClose {...home.close} />
      </main>
    </>
  );
}
