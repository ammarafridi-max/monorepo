import Container from '@travel-suite/frontend-shared/components/shared/layout/Container';
import PrimarySection from '@travel-suite/frontend-shared/components/shared/layout/PrimarySection';
import SocialLinks from '@travel-suite/frontend-shared/components/ui/v2/SocialLinks';
import { EMAIL, ADDRESS, GMB_URL, SOCIALS } from '@/config/contact';

export const metadata = {
  title: 'Contact Travl | Email Us or Visit Our Dubai Office',
  description:
    'Get in touch with Travl. Email info@travl.ae or find us at Regus, DAFZ, Dubai for help with your travel insurance policy.',
  alternates: { canonical: 'https://www.travl.ae/contact' },
};

export default function ContactPage() {
  return (
    <PrimarySection className="py-14 md:py-20">
      <Container className="max-w-3xl">
        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-6">
          Contact Us
        </h1>

        <p className="text-gray-600 leading-relaxed mb-4">
          The fastest way to reach us is email. We answer every message.
        </p>

        <p className="text-gray-600 leading-relaxed mb-8">
          For questions about an existing policy, please include your policy
          number. For a new policy, tell us where you&apos;re going, your travel
          dates and how many people are travelling, and we&apos;ll send a quote.
        </p>

        <div>
          <a
            href={`mailto:${EMAIL}`}
            className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-primary-700 hover:bg-primary-800 text-white text-sm font-semibold transition-colors"
          >
            Email {EMAIL}
          </a>
        </div>

        <div className="mt-12 grid gap-8 border-t border-gray-100 pt-10 sm:grid-cols-2">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-gray-400 mb-3">
              Our office
            </h2>
            <address className="not-italic text-gray-700 leading-relaxed">
              {ADDRESS}
            </address>
            <a
              href={GMB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-sm font-medium text-primary-700 hover:underline"
            >
              View on Google Maps
            </a>
          </div>

          <div>
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-gray-400 mb-3">
              Follow us
            </h2>
            <SocialLinks socials={SOCIALS} tone="light" />
          </div>
        </div>
      </Container>
    </PrimarySection>
  );
}
