import { EMAIL } from '@/config/contact';
import { faqArray, formatFaqArray } from '@/data/faqs';
import { buildMetadata, SITE_URL } from '@/lib/schema';
import {
  buildBreadcrumbList,
  buildFAQPage,
  buildGraph,
  buildOrganization,
  buildService,
  buildWebPage,
  buildWebsite,
} from '@/lib/schema';
import { HiCheck, HiOutlineClock, HiOutlineCurrencyDollar } from 'react-icons/hi';
import { MdOutlineHealthAndSafety, MdOutlineLuggage } from 'react-icons/md';
import QuickAnswer from '@/components/QuickAnswer';
import { getUsdPrices, usdTiers } from '@/lib/tiers';
import Hero from '@travel-suite/frontend-shared/components/sections/v1/Hero';
import AllForms from '@travel-suite/frontend-shared/components/forms/v1/AllForms';
import Process from '@travel-suite/frontend-shared/components/sections/v1/Process';
import About from '@travel-suite/frontend-shared/components/sections/v1/About';
import Benefits from '@travel-suite/frontend-shared/components/sections/v1/Benefits';
import Testimonials from '@/components/Testimonials';
import Contact from '@travel-suite/frontend-shared/components/sections/v1/Contact';
import BlogPosts from '@travel-suite/frontend-shared/components/sections/v1/BlogPosts';
import PrimarySection from '@travel-suite/frontend-shared/components/shared/layout/PrimarySection';
import Container from '@travel-suite/frontend-shared/components/shared/layout/Container';
import SectionTitle from '@travel-suite/frontend-shared/components/shared/layout/SectionTitle';
import FaqAccordion from '@travel-suite/frontend-shared/components/ui/v1/FaqAccordion';
import RelatedPages from '@/components/RelatedPages';
import { hotelService, processSteps } from '@/data/services';

const keyword = 'onward ticket';


const benefits = [
  {
    title: 'Accepted at Airline Check-In and Borders',
    text: 'Each onward ticket carries a verifiable PNR on global GDS platforms (Amadeus, Sabre, Travelport). Used for airline check-in, immigration officers, and border control where proof of onward travel is required.',
    icon: HiCheck,
  },
  {
    title: 'Instant Delivery',
    text: 'Our automated process ensures you receive your onward ticket by email within minutes, quick, seamless, and completely hassle-free.',
    icon: HiOutlineClock,
  },
  {
    title: 'Three Validity Tiers From USD 13',
    text: 'Pick the validity that fits how long you need proof of onward travel: 2 days for USD 13, 7 days for USD 19, or 14 days for USD 21. All tiers include the same verifiable PNR and instant email delivery.',
    icon: HiOutlineCurrencyDollar,
  },
];

const pageData = {
  meta: {
    title: 'Onward Ticket From USD 13 | Verifiable PNR in Minutes',
    description:
      'Need proof of onward travel for check-in or immigration? Get a verifiable onward ticket with a live PNR from USD 13, emailed in minutes.',
    canonical: 'https://www.dummyticket365.com/onward-ticket',
    productName: 'Onward Ticket',
  },
  sections: {
    hero: {
      title: 'Book a Verifiable Onward Ticket From USD 13',
      subtitle:
        'Proof of onward travel is a flight reservation showing you will leave the destination country within the permitted stay. Airlines and immigration officers accept a real reservation with a verifiable PNR and do not require a paid ticket. Ours is issued on Amadeus, Sabre, and Travelport in three validity tiers: 2 days USD 13, 7 days USD 19, 14 days USD 21.',
      form: <AllForms forms={['ticket', 'hotel']} />,
    },
    process: {
      title: 'Your Onward Ticket, Ready in 3 Easy Steps',
      subtitle: 'How To Book Your Reservation',
      keyword,
    },
    about: {
      title: 'About Us',
      text: 'We are an international travel services provider offering verifiable flight reservations and related travel documentation for travelers worldwide. Our services are used by thousands of customers each year for onward travel, immigration checks, and airline requirements. All reservations follow accepted airline formats and include a valid PNR code for verification',
      services: [
        {
          icon: <MdOutlineLuggage />,
          title: "Onward Tickets",
          description: "Verifiable flight reservations accepted by airlines and immigration officers worldwide. Includes a valid PNR, follows accepted airline formats, and is delivered instantly, without financial risk.",
        },
        hotelService,
        {
          icon: <MdOutlineHealthAndSafety />,
          title: "Travel Insurance by Email",
          description: `Genuine Schengen-compliant travel insurance issued by AXA. A practical addition to your travel documentation when applying for a European visa. Arranged on request, so email your trip details to ${EMAIL}.`,
        },
      ],
    },
    benefits: {
      title: 'Why Choose Dummy Ticket 365?',
      subtitle: 'Trusted supplier based in Dubai',
      benefits,
    },
    testimonials: {
      title: 'Testimonials',
      subtitle: 'What our customers say about us',
    },
    faqs: {
      title: 'Frequently Asked Questions',
      subtitle: 'Common questions answered',
      faqs: [
        {
          question: 'Onward ticket vs dummy ticket: what is the difference?',
          answer:
            'They are the same document used for different checks. A dummy ticket usually means a flight reservation submitted with a visa application. An onward ticket is that same reservation shown at airline check-in or immigration to prove you will leave the country. Both carry a live PNR, both are unticketed, and both are priced the same here.',
        },
        ...formatFaqArray(faqArray, keyword),
      ],
    },
    blogs: {
      title: 'Blog Posts',
      subtitle: 'Recently published blog posts',
    },
  },
};

export const metadata = buildMetadata(pageData.meta);

export default async function Page() {
  const usdPrices = await getUsdPrices();
  const breadcrumbPaths = [
    { label: 'Home', href: '/' },
    { label: 'Onward Ticket' },
  ];

  const graph = buildGraph([
    buildOrganization(),
    buildWebsite(),
    buildWebPage(pageData.meta),
    buildService({
      canonical: pageData.meta.canonical,
      name: pageData.meta.productName,
      description: pageData.meta.description,
    }),
    {
      '@type': 'Product',
      '@id': `${pageData.meta.canonical}#product`,
      name: pageData.meta.productName,
      description: pageData.meta.description,
      url: pageData.meta.canonical,
      image: [`${SITE_URL}/logo.png`],
      brand: { '@id': `${SITE_URL}/#organization` },
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'USD',
        lowPrice: String(usdPrices['2 Days']),
        highPrice: String(usdPrices['14 Days']),
        offerCount: 3,
        availability: 'https://schema.org/InStock',
        url: pageData.meta.canonical,
        seller: { '@id': `${SITE_URL}/#organization` },
      },
    },
    buildFAQPage({
      canonical: pageData.meta.canonical,
      title: pageData.sections.faqs.title,
      description: pageData.meta.description,
      faqs: pageData.sections.faqs.faqs,
    }),
    buildBreadcrumbList({ paths: breadcrumbPaths }),
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
      />
      <Hero
        title={pageData.sections.hero.title}
        subtitle={pageData.sections.hero.subtitle}
        form={pageData.sections.hero.form}
        pills={[
          'Onward tickets from USD 13',
          'Issued via global GDS platforms',
          'Valid, verifiable PNR',
          'Delivered in minutes',
        ]}
        breadcrumbPaths={breadcrumbPaths}
      />
      <QuickAnswer
        question="What counts as proof of onward travel?"
        answer="A flight reservation showing you will leave the country within the permitted stay. Airlines check for it at the counter when you hold a one-way booking, and immigration officers may ask at the border. A live reservation with a verifiable PNR satisfies both without you buying a second fare you never intend to fly."
        tiers={usdTiers(usdPrices)}
      />
      <Process
        title={pageData.sections.process.title}
        subtitle={pageData.sections.process.subtitle}
        steps={processSteps}
      />
      <About
        title={pageData.sections.about.title}
        text={pageData.sections.about.text}
        services={pageData.sections.about.services}
      />
      <Benefits
        title={pageData.sections.benefits.title}
        subtitle={pageData.sections.benefits.subtitle}
        benefits={pageData.sections.benefits.benefits}
      />
      <Testimonials
        title={pageData.sections.testimonials.title}
        subtitle={pageData.sections.testimonials.subtitle}
      />
      <PrimarySection id="faq" className="py-section bg-gray-50/70">
        <Container>
          <SectionTitle
            align="center"
            subtitle={pageData.sections.faqs.subtitle}
            className="mb-10 md:mb-12"
          >
            {pageData.sections.faqs.title}
          </SectionTitle>
          <div className="rounded-2xl border border-white bg-white p-4 md:p-7 shadow-[0_14px_35px_rgba(16,24,40,0.08)]">
            <div className="flex flex-col gap-1">
              {pageData.sections.faqs.faqs.map((faq, i) => (
                <FaqAccordion key={i} question={faq.question}>
                  {faq.answer}
                </FaqAccordion>
              ))}
            </div>
          </div>
        </Container>
      </PrimarySection>
      <BlogPosts
        title={pageData.sections.blogs.title}
        subtitle={pageData.sections.blogs.subtitle}
      />
      <RelatedPages
        title="Related Dummy Ticket Pages"
        subtitle="Country-specific options for visa applications"
        links={[
          { anchor: 'Dummy ticket for a Schengen visa', href: '/dummy-ticket-schengen-visa', blurb: 'EU Visa Code Article 14 compliant, accepted at VFS, BLS, and TLScontact.' },
          { anchor: 'Dummy ticket for a UK visa', href: '/dummy-ticket-uk-visa', blurb: 'Standard Visitor visa file ready, no paid ticket needed before approval.' },
          { anchor: 'Dummy ticket for a Canada visa', href: '/dummy-ticket-canada-visa', blurb: 'Aligned with IRCC guidance on flight bookings before approval.' },
          { anchor: 'Dummy ticket for an Australia visa', href: '/dummy-ticket-australia-visa', blurb: 'Formatted for the Subclass 600 ImmiAccount upload.' },
        ]}
      />
      <Contact
        email={EMAIL} />
    </>
  );
}
