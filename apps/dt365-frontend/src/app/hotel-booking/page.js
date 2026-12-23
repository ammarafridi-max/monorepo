import { EMAIL } from '@/config/contact';
import QuickAnswer from '@/components/QuickAnswer';
import RelatedPages from '@/components/RelatedPages';
import { getHotelPricing } from '@/lib/tiers';
import {
  SITE_URL,
  buildBreadcrumbList,
  buildFAQPage,
  buildGraph,
  buildMetadata,
  buildOrganization,
  buildProduct,
  buildService,
  buildWebPage,
  buildWebsite,
} from '@/lib/schema';
import Hero from '@travel-suite/frontend-shared/components/sections/v1/Hero';
import AllForms from '@travel-suite/frontend-shared/components/forms/v1/AllForms';
import Process from '@travel-suite/frontend-shared/components/sections/v1/Process';
import Benefits from '@travel-suite/frontend-shared/components/sections/v1/Benefits';
import FAQ from '@/components/FAQ';
import Contact from '@travel-suite/frontend-shared/components/sections/v1/Contact';
import {
  HiOutlineUserCircle,
  HiOutlineCalendarDays,
  HiOutlineCurrencyDollar,
  HiOutlineDocumentCheck,
  HiOutlineSquares2X2,
  HiOutlineEnvelope,
} from 'react-icons/hi2';

export const revalidate = 300;

const CANONICAL = `${SITE_URL}/hotel-booking`;
const PRODUCT_NAME = 'Hotel Reservation for Visa';
const QUESTION = 'Do you need a hotel reservation for a visa?';

const usd = (n) => `USD ${n}`;

const priceSentence = ({ basePrice, perExtraNight }) =>
  perExtraNight > 0
    ? `${usd(basePrice)} for the first night and ${usd(perExtraNight)} for each extra night`
    : `${usd(basePrice)} per reservation, whatever the length of your stay`;

export async function generateMetadata() {
  const { basePrice } = await getHotelPricing('USD');
  return buildMetadata({
    title: `Hotel Reservation for Visa From USD ${basePrice} | Confirmed by Email`,
    description: `A confirmed hotel reservation in your name for your visa application, matched to your flight dates and emailed within hours. From USD ${basePrice}.`,
    canonical: CANONICAL,
  });
}

const processSteps = [
  {
    title: 'Search your city and dates',
    text: 'Enter the city you are visiting and your check-in and check-out dates, then pick a hotel from the results. Use the same dates as your flight reservation.',
  },
  {
    title: 'Add the guest details',
    text: 'Enter each name exactly as it appears in the passport, so the confirmation matches the rest of your visa file.',
  },
  {
    title: 'Pay and get it by email',
    text: 'Pay securely online. Our team books the room by hand and emails you the confirmation, usually within a few hours.',
  },
];

const relatedLinks = [
  {
    anchor: 'Dummy ticket for a Schengen visa',
    href: '/dummy-ticket-schengen-visa',
    blurb: 'The flight reservation that sits next to your hotel booking.',
  },
  {
    anchor: 'Dummy ticket for any visa',
    href: '/dummy-ticket-for-visa',
    blurb: 'What consulates ask for, by visa type.',
  },
  {
    anchor: 'Verifiable dummy ticket',
    href: '/verifiable-dummy-ticket',
    blurb: 'How a consulate checks a flight reservation.',
  },
  {
    anchor: 'Dummy ticket for a Japan visa',
    href: '/dummy-ticket-japan-visa',
    blurb: 'Flight reservation for a Japanese visa file.',
  },
];

export default async function Page() {
  const pricing = await getHotelPricing('USD');
  const from = usd(pricing.basePrice);

  const answer = `Usually, yes. Schengen applications and many other visitor visas ask for proof of where you will stay, and a confirmed hotel reservation in your name is the simplest way to show it. We book one by hand to match the dates on your flight reservation and email you the confirmation, usually within a few hours, from ${from}.`;

  const benefits = [
    {
      title: 'Booked by a Real Person',
      text: 'An agent books your room by hand and checks the names and dates before the confirmation goes out, so it is right the first time.',
      icon: HiOutlineUserCircle,
    },
    {
      title: 'Matched to Your Flight Dates',
      text: 'Use the same dates as your dummy ticket and both documents line up. A consulate reads them together, and dates that agree are one less reason to doubt the file.',
      icon: HiOutlineCalendarDays,
    },
    {
      title: 'One Clear Price',
      text: `A hotel reservation costs ${priceSentence(pricing)}. You see the total before you pay.`,
      icon: HiOutlineCurrencyDollar,
    },
    {
      title: 'Ready for Your Application',
      text: 'You get the hotel confirmation as proof of accommodation, ready to print or upload with the rest of your visa documents.',
      icon: HiOutlineDocumentCheck,
    },
    {
      title: 'Book It With Your Dummy Ticket',
      text: 'The flight reservation and the hotel reservation sit in the same form, so you can cover both halves of the travel plan in one sitting.',
      icon: HiOutlineSquares2X2,
    },
    {
      title: 'A Person Answers Your Email',
      text: `If something needs changing, email ${EMAIL} and someone on the team replies.`,
      icon: HiOutlineEnvelope,
    },
  ];

  const faqs = [
    { question: QUESTION, answer },
    {
      question: 'How much does a hotel reservation for a visa cost?',
      answer: `${priceSentence(pricing).replace(/^./, (c) => c.toUpperCase())}. The price covers the reservation for the whole stay, and you see the total in the form before you pay.`,
    },
    {
      question: 'How long does it take to get the hotel reservation?',
      answer:
        'Usually a few hours. Nothing is automated: an agent books the room by hand and emails you the confirmation as soon as it is done. Order it a day or so before your appointment rather than an hour before.',
    },
    {
      question: 'Is it a real hotel booking?',
      answer:
        'Yes. An agent books a real room at the hotel you choose and emails you the confirmation for it. It is not a template or a mock-up.',
    },
    {
      question: 'Should the hotel dates match my flight reservation?',
      answer:
        'Yes. Check-in should fall on or after your arrival date and check-out on or before your departure. Consulates read the documents side by side, and dates that disagree are one of the easiest reasons to question a file.',
    },
    {
      question: 'Can I book a hotel reservation and a dummy ticket together?',
      answer:
        'Yes. Both are in the form at the top of this page. Book the flight reservation on the Ticket tab and the hotel on the Hotel tab, using the same dates for both.',
    },
    {
      question: 'Do you arrange travel insurance too?',
      answer: `Yes, by email. Travel insurance is not sold on the site, but we arrange it on request. Email your trip details to ${EMAIL} and we will prepare your cover.`,
    },
  ];

  const breadcrumbPaths = [{ label: 'Home', href: '/' }, { label: PRODUCT_NAME }];
  const description = `A confirmed hotel reservation for your visa application, booked by our team to match your flight dates. From ${from}.`;

  const schema = buildGraph([
    buildOrganization(),
    buildWebsite(),
    buildWebPage({ canonical: CANONICAL, title: PRODUCT_NAME, description }),
    buildService({ canonical: CANONICAL, name: PRODUCT_NAME, description }),
    buildProduct({
      canonical: CANONICAL,
      name: PRODUCT_NAME,
      description,
      price: String(pricing.basePrice),
      currency: 'USD',
    }),
    buildFAQPage({
      canonical: CANONICAL,
      title: 'Frequently Asked Questions',
      description: 'Hotel reservations for visa applications.',
      faqs,
    }),
    buildBreadcrumbList({ paths: breadcrumbPaths }),
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <Hero
        title={`Hotel Reservation for Your Visa From ${from}`}
        subtitle="A confirmed hotel reservation in your name, booked by our team to match the dates on your flight reservation and emailed to you, usually within a few hours. Proof of accommodation for Schengen and other visitor visa files, ordered in the same form as your dummy ticket."
        form={<AllForms forms={['hotel', 'ticket']} />}
        pills={['Booked by our team', 'Matches your flight dates', `From ${from}`, 'Emailed within hours']}
        breadcrumbPaths={breadcrumbPaths}
      />
      <QuickAnswer question={QUESTION} answer={answer} />
      <Process
        title="How to Get a Hotel Reservation for Your Visa"
        subtitle="Search your city and dates, add the guest names, and pay. Our team books the room and emails the confirmation."
        steps={processSteps}
      />
      <Benefits
        title="Why Book Your Hotel Reservation With Us"
        subtitle="What you get, and what we check before it reaches you"
        benefits={benefits}
      />
      <FAQ title="Frequently Asked Questions" subtitle="Hotel reservations for visa applications" faqs={faqs} />
      <RelatedPages
        title="Related Dummy Ticket Pages"
        subtitle="The flight side of your visa file"
        links={relatedLinks}
      />
      <Contact email={EMAIL} />
    </>
  );
}
