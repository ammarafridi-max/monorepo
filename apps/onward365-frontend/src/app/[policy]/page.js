import { notFound } from 'next/navigation';
import Container from '@travel-suite/frontend-shared/components/shared/layout/Container';
import { supportEmail } from '@/config';

const pages = {
  'terms-and-conditions': {
    title: 'Terms of service',
    paragraphs: [
      'OnwardTicket365 provides temporary flight reservations for proof of onward travel. You need a separately purchased ticket to board a flight.',
      'Check that the passenger names, route, dates, and reservation validity match your plans before you pay. Check with your airline or the relevant authority about the documents they accept.',
      'The checkout shows the amount and currency for your booking. Use an email address you can access so you can receive your itinerary.',
    ],
  },
  'privacy-policy': {
    title: 'Privacy policy',
    paragraphs: [
      'When you request a reservation, we use your passenger, itinerary, and contact details to process the booking, send the itinerary, and respond to support requests.',
      'We use service providers for flight search and reservation operations, payment processing, and email delivery. The selected payment provider handles your payment details.',
      'For privacy questions, contact us using the address below.',
    ],
  },
  'cancellation-and-refunds': {
    title: 'Cancellation and refunds',
    paragraphs: [
      'If you need to cancel or request a refund, email us with your booking reference and the email address used at checkout. Include any details that will help us find and review your order.',
      'We’ll confirm which options are available for your booking.',
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(pages).map(policy => ({ policy }));
}

export async function generateMetadata({ params }) {
  const { policy } = await params;
  if (!Object.hasOwn(pages, policy)) notFound();
  return { title: pages[policy].title, alternates: { canonical: `/${policy}` } };
}

export default async function PolicyPage({ params }) {
  const { policy } = await params;
  if (!Object.hasOwn(pages, policy)) notFound();
  const { title, paragraphs } = pages[policy];
  return (
    <main>
      <Container className="policy-page">
        <h1>{title}</h1>
        {paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        <p><a href={`mailto:${supportEmail}`}>{supportEmail}</a></p>
      </Container>
    </main>
  );
}
