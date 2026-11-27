import { EMAIL } from '@/config/contact';
import Hero from '@travel-suite/frontend-shared/components/sections/v1/Hero';
import AllForms from '@travel-suite/frontend-shared/components/forms/v1/AllForms';
import Process from '@travel-suite/frontend-shared/components/sections/v1/Process';
import About from '@travel-suite/frontend-shared/components/sections/v1/About';
import Benefits from '@travel-suite/frontend-shared/components/sections/v1/Benefits';
import Testimonials from '@travel-suite/frontend-shared/components/sections/v1/Testimonials';
import FAQ from '@travel-suite/frontend-shared/components/sections/v1/FAQ';
import Contact from '@travel-suite/frontend-shared/components/sections/v1/Contact';
import BlogPosts from '@travel-suite/frontend-shared/components/sections/v1/BlogPosts';
import PricingTiers from '@/components/lp/PricingTiers';
import BookCta from '@/components/lp/BookCta';
import { SITE_URL } from '@/lib/schema';
import { Check, Clock, DollarSign } from 'lucide-react';
import {
  MdOutlineAirplaneTicket,
  MdOutlineHealthAndSafety,
  MdOutlineHotel,
} from 'react-icons/md';

const keyword = 'Schengen visa flight reservation';

const processSteps = [
  {
    title: 'Enter your Schengen trip details',
    text: 'Tell us which Schengen country you are applying to, your intended entry and exit dates, and the traveller names exactly as they appear in your passport. It takes about two minutes.',
  },
  {
    title: 'Pick a validity that covers your appointment',
    text: 'Choose how long the reservation stays live. Match it to your VFS or BLS appointment date rather than your departure date, so the booking is still valid on the day your file is reviewed. Need Schengen travel insurance or a hotel reservation in the same file? Add insurance at checkout or email us for accommodation.',
  },
  {
    title: 'Pay and get it in minutes',
    text: 'Pay securely and your reservation arrives by email within 10 to 15 minutes, day or night. Print it or attach the PDF to your application. No office visit, no queue.',
  },
];

const testimonials = [
  {
    quote: 'Travl made my visa process incredibly smooth and totally stress-free. The booking was fast, the reservation looked real, and I had no issues at the embassy. Great service for anyone needing quick and professional travel documents on short notice.',
    name: 'David S.',
    location: 'Traveler from the United States',
    stars: 5,
  },
  {
    quote: 'I was in a rush and Travl delivered exactly what I needed. The process was simple, the service was reliable, and I had my reservation ready in minutes. It saved me a lot of stress when applying for my visa. Definitely using this again in the future.',
    name: 'Maria K.',
    location: 'Tourist from the United Kingdom',
    stars: 5,
  },
  {
    quote: 'The entire experience with Travl was seamless from start to finish. I got my flight reservation within minutes, and it worked perfectly for my Schengen visa. Fast response, clear instructions, and great support. Highly recommend to travelers in need.',
    name: 'Ahmed R.',
    location: 'Frequent Flyer from India',
    stars: 5,
  },
];

const benefits = [
  {
    title: 'Accepted at VFS and BLS',
    text: 'Every booking is issued through official airline systems with a live PNR, so the Schengen application centres that handle French, German, Italian, Spanish and Dutch files can verify it the same way they verify any airline booking.',
    icon: Check,
  },
  {
    title: 'Ready before your appointment',
    text: 'Schengen slots get booked out and rescheduled at short notice. Your reservation reaches your inbox within 10 to 15 minutes of payment, 24 hours a day, so a Monday morning appointment is never a problem.',
    icon: Clock,
  },
  {
    title: 'From AED 49',
    text: 'A Schengen file can get expensive once you add the visa fee, insurance and appointment costs. A verifiable reservation starts at AED 49, which is a fraction of what a refundable ticket ties up while you wait for a decision.',
    icon: DollarSign,
  },
];

const faqs = [
  {
    question: 'What is a flight reservation for a Schengen visa?',
    answer:
      'It is a real airline booking, held on the airline system with a live PNR, that shows the flights you intend to take into and out of the Schengen area. It is not a purchased ticket. You submit it as the proof of transport your application asks for, and you only buy the actual ticket once the visa is approved.',
  },
  {
    question: 'Do Schengen embassies accept a reservation instead of a paid ticket?',
    answer:
      'Yes. Article 14 of the EU Visa Code asks for evidence of your intended transport, not proof that you have already paid for it. Embassies and application centres routinely accept a booking with a verifiable PNR. Several consulates actively advise against buying a ticket before a decision, because a refusal would leave you out of pocket.',
  },
  {
    question: 'How do I verify the reservation before I submit it?',
    answer:
      'Every booking carries a live PNR that can be checked on the global distribution systems embassies, airlines and travel agents use, which are Amadeus, Sabre and Travelport. With some airlines, including Emirates and Etihad, you can also look it up under Manage Booking on their own site. Not every airline displays unpaid reservations publicly, so the GDS check is the one that always works.',
  },
  {
    question: 'How much does a Schengen visa flight reservation cost?',
    answer:
      'Pricing follows the validity period you choose, not the route or the airline. Two days is AED 49, seven days is AED 69, and fourteen days is AED 79. The same price covers one way and return reservations, per person.',
  },
  {
    question: 'Which validity period should I choose for a Schengen appointment?',
    answer:
      'Match it to your appointment date, not your travel date. If your VFS or BLS slot is within 48 hours, two days is enough. For a standard processing window, seven days is the usual choice. Pick fourteen days if your file goes through a second review or you are applying well ahead of your trip.',
  },
  {
    question: 'Does it work for every Schengen country?',
    answer:
      'Yes. The same reservation format is accepted across all Schengen member states, whether you are applying to France, Germany, Italy, Spain, the Netherlands, Greece, Austria, Switzerland or any other member. The document does not change by country, so apply through whichever consulate holds your main destination.',
  },
  {
    question: 'Will my Schengen application be refused because I used a reservation?',
    answer:
      'No. A verifiable booking is a normal part of a Schengen file and is not a ground for refusal. Refusals happen over things like unclear travel purpose, weak financial evidence or inconsistent dates. What does cause trouble is a reservation that has already expired by the time an officer opens your file, which is why the validity period matters more than the price.',
  },
  {
    question: 'Do I need travel insurance for my Schengen visa as well?',
    answer:
      'Yes, and it is mandatory rather than optional. A Schengen visa requires travel medical insurance with at least EUR 30,000 of cover, valid across the whole Schengen area for your entire stay. Travl issues AXA-backed policies that meet that requirement, and you can add one at checkout so both documents are ready together.',
  },
  {
    question: 'Can you provide a hotel reservation too?',
    answer:
      'Yes. Proof of accommodation sits alongside proof of transport in a Schengen file, and we provide hotel reservations formatted to meet what application centres expect. Email us your trip details and we will prepare it for you.',
  },
  {
    question: 'How quickly will I receive it?',
    answer:
      'Within 10 to 15 minutes of payment, 24 hours a day, 7 days a week. If your appointment is sooner than that, email us your order reference and we will push it to the front of the queue.',
  },
  {
    question: 'What payment methods do you accept?',
    answer:
      "You can pay on our website through Stripe's secure Checkout, or by payment link if you would rather transfer, which is available on request.",
  },
  {
    question: 'What if my appointment date moves?',
    answer:
      'Email us and we will reissue the reservation with the new dates at no extra charge. Schengen appointments get rescheduled often, so this is a routine request rather than an exception.',
  },
  {
    question: 'Is there a money-back guarantee?',
    answer:
      'Yes, in one case. If your Schengen visa is refused because the reservation we sent had expired or could not be verified, email us the refusal letter and we refund the order in full. We do not refund a change of plans, or a refusal on other grounds such as finances or travel history.',
  },
  {
    question: 'How do I contact support?',
    answer: `Email us at ${EMAIL}. Support runs 24/7 and replies within 10 to 15 minutes.`,
  },
];

const pageData = {
  meta: {
    title: 'Flight Reservation for Schengen Visa From AED 49 | Verifiable PNR',
    description:
      'Get a verifiable flight reservation for your Schengen visa from AED 49. Live PNR, accepted at VFS and BLS, delivered by email in 10 to 15 minutes.',
    canonical: `${SITE_URL}/lp/flight-reservation-schengen-visa`,
  },
  sections: {
    hero: {
      title: 'Flight Reservation for a Schengen Visa From AED 49',
      subtitle:
        'Your Schengen file needs proof of transport, not a paid ticket. We issue a real airline booking with a live PNR that VFS, BLS and the consulates can verify, so you keep your money until the visa is approved. From AED 49, in your inbox within 10 to 15 minutes.',
    },
    process: {
      title: 'How Do You Get a Flight Reservation for a Schengen Visa?',
      subtitle:
        'Three steps from your appointment date to a verifiable booking in your inbox',
    },
    about: {
      title: 'What Is a Flight Reservation for a Schengen Visa?',
      text: (
        <>
          It is a genuine airline booking held with a live PNR that shows your
          intended flights into and out of the Schengen area, without you paying
          for the ticket. Article 14 of the{' '}
          <a
            href="https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32009R0810"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-gray-900"
          >
            EU Visa Code
          </a>{' '}
          asks applicants for evidence of transport, and a verifiable reservation
          satisfies it. You buy the ticket once the decision comes back.
        </>
      ),
      services: [
        {
          icon: <MdOutlineAirplaneTicket />,
          title: 'Schengen Flight Reservations',
          description:
            'A real booking with a verifiable PNR, issued through official airline systems and accepted at VFS, BLS and Schengen consulates. Choose a validity that still covers you on the day your file is reviewed.',
        },
        {
          icon: <MdOutlineHealthAndSafety />,
          title: 'Schengen Travel Insurance',
          description:
            'Cover that meets the mandatory EUR 30,000 medical minimum across the Schengen area, issued by AXA and sent instantly. Add it at checkout so your transport and insurance documents are ready at the same time.',
        },
        {
          icon: <MdOutlineHotel />,
          title: 'Hotel Reservations',
          description:
            'Proof of accommodation formatted the way Schengen application centres expect it. Email us your dates and destination and we will prepare it alongside your flight reservation.',
        },
      ],
    },
    benefits: {
      title: 'Why Book Your Schengen Reservation With Travl?',
      subtitle:
        'A Dubai based team that handles Schengen files every day, with support that answers',
      benefits,
    },
    testimonials: {
      title: 'What Do Our Customers Say?',
      subtitle:
        'Travellers who used Travl documents in their visa applications and got approved',
      testimonials,
    },
    faqs: {
      title: 'Schengen Visa Flight Reservation FAQs',
      subtitle:
        'Acceptance, verification, validity periods and what to submit with your Schengen file',
      faqs,
    },
    blogs: {
      title: 'What Should You Read Next?',
      subtitle:
        'Recent guides on Schengen applications, insurance requirements and travel documents',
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
    index: false,
    follow: false,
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

export default function FlightReservationSchengenVisaLandingPage() {
  return (
    <>
      <Hero
        title={pageData.sections.hero.title}
        subtitle={pageData.sections.hero.subtitle}
        form={<AllForms />}
        pills={[
          'Accepted at VFS & BLS',
          'Verifiable PNR Code',
          'Delivered in Minutes',
          'Starts from AED 49',
        ]}
      />
      <Process
        title={pageData.sections.process.title}
        subtitle={pageData.sections.process.subtitle}
        steps={processSteps}
      />
      <PricingTiers
        title="How Much Does a Schengen Visa Flight Reservation Cost?"
        subtitle="Pick the validity period that covers your VFS or BLS appointment"
        keyword={keyword}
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
      />
      <BookCta className="pb-16 md:pb-20 px-6" />
      <BlogPosts
        title={pageData.sections.blogs.title}
        subtitle={pageData.sections.blogs.subtitle}
      />
      <Contact email={EMAIL} replyTime="within 10 to 15 minutes, 24/7" />
    </>
  );
}
