import { supportEmail } from '@/config';
import QuickAnswer from '@travel-suite/frontend-shared/components/sections/v1/QuickAnswer';
import { getUsdPrices, usdTiers } from '@/lib/tiers';
import Hero from '@travel-suite/frontend-shared/components/sections/v1/Hero';
import AllForms from '@travel-suite/frontend-shared/components/forms/v1/AllForms';
import Process from '@travel-suite/frontend-shared/components/sections/v1/Process';
import About from '@travel-suite/frontend-shared/components/sections/v1/About';
import Benefits from '@travel-suite/frontend-shared/components/sections/v1/Benefits';
import Testimonials from '@travel-suite/frontend-shared/components/sections/v1/Testimonials';
import FAQ from '@travel-suite/frontend-shared/components/sections/v1/FAQ';
import Contact from '@travel-suite/frontend-shared/components/sections/v1/Contact';
import {
  SITE_URL,
  buildFAQPage,
  buildGraph,
  buildOrganization,
  buildService,
  buildWebPage,
  buildWebsite,
} from '@/lib/schema';
import {
  HiArrowsRightLeft,
  HiCheckBadge,
  HiGlobeAlt,
  HiOutlineClock,
  HiOutlineCurrencyDollar,
  HiShieldCheck,
} from 'react-icons/hi2';
import { MdOutlineAirplaneTicket, MdOutlineSyncAlt } from 'react-icons/md';

const keyword = 'onward ticket';

const benefits = [
  {
    title: 'Ticket in Minutes, Not Hours',
    text: 'Pay and the itinerary lands in your inbox in minutes, around the clock. No forms to email back, no waiting for someone to wake up in another time zone.',
    icon: HiOutlineClock,
  },
  {
    title: 'A Real PNR You Can Check',
    text: 'Every onward ticket is a live reservation on Amadeus, Sabre or Travelport with a six-character PNR. Airline staff and border officers look it up the same way they would any booking.',
    icon: HiShieldCheck,
  },
  {
    title: 'From USD 13, Not USD 300',
    text: 'You pay for the reservation, not the flight. That is the point of an onward ticket: proof you plan to leave without paying for a seat you may never use.',
    icon: HiOutlineCurrencyDollar,
  },
  {
    title: 'Accepted at Check-in and Borders',
    text: 'The itinerary follows the standard airline format, with real flight numbers, dates and routes. It is what airlines and immigration expect to see when they ask for onward travel.',
    icon: HiCheckBadge,
  },
  {
    title: 'Pick How Long It Stays Live',
    text: 'Two days for a flight tomorrow, seven or fourteen if you are still working out your plans. Choose the validity that covers the moment someone will ask for it.',
    icon: HiGlobeAlt,
  },
  {
    title: 'Plans Change, No Problem',
    text: 'Nothing is locked in. If your dates move, book another onward ticket for the new window. There is no airline fare to lose and no change fee to argue about.',
    icon: HiArrowsRightLeft,
  },
];

const testimonials = [
  {
    quote:
      'Booked it in the taxi to the airport and had the PDF before I reached check-in. The agent typed in the PNR, nodded, done.',
    name: 'Daniel M.',
    location: 'Traveler – Used an onward ticket at airline check-in',
    stars: 5,
  },
  {
    quote:
      'Immigration in Bangkok asked how I was leaving. I showed the itinerary on my phone, they checked the booking, and that was it. Cost me less than lunch.',
    name: 'Priya S.',
    location: 'Backpacker – Used an onward ticket for immigration',
    stars: 5,
  },
  {
    quote:
      'I needed proof of onward travel to board a one-way flight. Paid, got the ticket by email a few minutes later, no back and forth. Exactly what it says.',
    name: 'Tom W.',
    location: 'Digital nomad – Used an onward ticket for a one-way flight',
    stars: 5,
  },
];

const faqs = [
  {
    question: 'What is an onward ticket?',
    answer:
      'An onward ticket is a real flight reservation that shows you plan to leave the country you are entering. It carries a verifiable PNR but is not a paid airline ticket. Airlines ask for one before boarding one-way flights, and immigration officers ask for one on arrival in many countries.',
  },
  {
    question: 'How fast will I get my onward ticket?',
    answer:
      'Usually within a few minutes of payment, any time of day. It is sent to the email address you enter at checkout as a PDF itinerary with the PNR on it.',
  },
  {
    question: 'How much does an onward ticket cost?',
    answer:
      'An onward ticket costs USD 13 for 2 days validity, USD 19 for 7 days, or USD 21 for 14 days. All three carry the same verifiable PNR and the same airline format, so pick the validity that covers your flight or your arrival.',
  },
  {
    question: 'Can the airline or immigration verify it?',
    answer:
      'Yes. The reservation is live on a global distribution system, so anyone with the PNR and your surname can retrieve it, the same way they would check any airline booking.',
  },
  {
    question: 'Can I fly with an onward ticket?',
    answer:
      'No. It is a reservation, not a purchased ticket. It proves you have onward travel booked. If you decide to take that flight, you buy the fare from the airline.',
  },
  {
    question: 'How long should the validity be?',
    answer:
      'Long enough to cover the moment someone asks for it. Flying tomorrow, pick 2 days. Arriving next week and unsure when immigration will check, pick 7 or 14 days.',
  },
  {
    question: 'What if my plans change?',
    answer:
      'Book another onward ticket for the new dates. There is no fare to lose and nothing to cancel. Email us with your booking reference if you need a hand with an existing order.',
  },
];

const pageData = {
  meta: {
    title: 'Onward Ticket in Minutes from USD 13 | Verifiable PNR',
    description:
      'Get an onward ticket with a verifiable PNR for airline check-in and immigration. Pay, and the itinerary is in your inbox in minutes. From USD 13.',
    canonical: SITE_URL,
    productName: 'Onward Ticket',
  },
  sections: {
    hero: {
      title: 'Onward Ticket in Minutes, From USD 13',
      subtitle:
        'A real flight reservation with a verifiable PNR, issued on Amadeus, Sabre or Travelport. Show it at airline check-in or to immigration as proof of onward travel. You pay for the reservation, not the flight. Pick your route, pick the validity, pay, and it is in your inbox in minutes.',
    },
    process: {
      title: 'Get Your Onward Ticket in 3 Steps',
      subtitle:
        'Two minutes, start to finish. Enter the route and date, choose how long the reservation needs to stay live, pay. The itinerary arrives by email with the PNR on it.',
      keyword,
    },
    about: {
      title: 'About Us',
      text: 'We do one thing: onward tickets, fast and cheap. Each reservation is issued on a global distribution system with a real PNR, so it holds up when an airline or a border officer checks it. No upsells, no paperwork, no waiting. You can expect:',
      services: [
        {
          icon: <MdOutlineAirplaneTicket />,
          title: 'One-Way Onward Tickets',
          description:
            'A live reservation out of the country you are entering, with a verifiable PNR, delivered in minutes. The document airlines and immigration ask for before a one-way trip.',
        },
        {
          icon: <MdOutlineSyncAlt />,
          title: 'Return Reservations',
          description:
            'Need to show a flight home as well? Book a return itinerary in the same format, with the same PNR verification, for the same flat price per ticket.',
        },
      ],
    },
    benefits: {
      title: 'Why Get Your Onward Ticket From OnwardTicket365?',
      subtitle:
        'Fast, cheap and no-nonsense. A verifiable reservation at the price of a coffee, in your inbox before you finish queuing.',
      benefits,
    },
    testimonials: {
      title: 'Testimonials',
      subtitle: 'What travelers say about getting their onward ticket from us',
      testimonials,
    },
    faqs: {
      title: 'Frequently Asked Questions',
      subtitle: 'Straight answers about onward tickets',
      faqs,
    },
  },
};

export const metadata = {
  title: pageData.meta.title,
  description: pageData.meta.description,
  alternates: {
    canonical: pageData.meta.canonical,
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    url: pageData.meta.canonical,
    title: pageData.meta.title,
    description: pageData.meta.description,
    images: [`${SITE_URL}/og-image.png`],
  },
  twitter: {
    card: 'summary_large_image',
    title: pageData.meta.title,
    description: pageData.meta.description,
    images: [`${SITE_URL}/og-image.png`],
  },
};

export default async function HomePage() {
  const usdPrices = await getUsdPrices();
  const schema = buildGraph([
    buildOrganization(),
    buildWebsite(),
    buildWebPage({
      canonical: pageData.meta.canonical,
      title: pageData.meta.title,
      description: pageData.meta.description,
    }),
    buildService({
      canonical: pageData.meta.canonical,
      name: pageData.meta.productName,
      description: pageData.meta.description,
    }),
    buildFAQPage({
      canonical: pageData.meta.canonical,
      title: 'Frequently Asked Questions',
      description: pageData.meta.description,
      faqs: pageData.sections.faqs.faqs,
    }),
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />

      <Hero
        title={pageData.sections.hero.title}
        subtitle={pageData.sections.hero.subtitle}
        form={<AllForms forms={['ticket']} />}
        pills={[
          'Onward tickets from USD 13',
          'Valid 6-digit PNR',
          'Accepted at check-in and borders',
          'Delivered in minutes',
        ]}
      />
      <QuickAnswer
        sectionId="pricing"
        question="What is an onward ticket?"
        answer="An onward ticket is a real but unticketed flight reservation with a verifiable six-character PNR, issued on Amadeus, Sabre or Travelport. Airlines ask for it before boarding a one-way flight and immigration asks for it on arrival, where proof of onward travel is required and a paid ticket is not. It starts at USD 13 and arrives by email in minutes."
        tiers={usdTiers(usdPrices)}
      />
      <Process
        title={pageData.sections.process.title}
        subtitle={pageData.sections.process.subtitle}
        keyword={pageData.sections.process.keyword}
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
        testimonials={pageData.sections.testimonials.testimonials}
      />
      <FAQ
        title={pageData.sections.faqs.title}
        subtitle={pageData.sections.faqs.subtitle}
        faqs={pageData.sections.faqs.faqs}
        faqHref={`mailto:${supportEmail}`}
        faqLinkLabel="Email us"
      />
      <Contact email={supportEmail} faqHref="#faq" />
    </>
  );
}
