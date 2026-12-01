import Link from 'next/link';
import Container from '@travel-suite/frontend-shared/components/shared/layout/Container';
import PageHeader from '@/components/design-system/PageHeader';
import { PROSE_LINK, ProseCard, ProseHeading, ProseList } from '@/components/design-system/Prose';
import { buildMetadata } from '@/lib/schema';

export const pageData = {
  meta: {
    title: 'Terms & Conditions',
    description:
      'Read the official Terms & Conditions of VisaWadi to understand service usage, refunds, legal responsibility, and policies.',
    canonical: 'https://www.visawadi.com/terms-and-conditions',
  },
  breadcrumb: [
    { label: 'Home', path: '/' },
    { label: 'Terms & Conditions', path: '/terms-and-conditions' },
  ],
  sections: {
    hero: {
      title: 'Terms & Conditions',
      subtitle:
        'Welcome to VisaWadi. By using our website (https://www.visawadi.com) or purchasing any service from us, you agree to comply with the Terms & Conditions below. Please read them carefully before proceeding.',
      points: ['Clear & Transparent', 'No Hidden Clauses', 'UAE Jurisdiction', 'Updated Regularly'],
    },
  },
};

export const metadata = buildMetadata(pageData.meta);

export default function Page() {
  return (
    <>
      <PageHeader
        breadcrumbPaths={pageData.breadcrumb}
        title={pageData.sections.hero.title}
        lede={pageData.sections.hero.subtitle}
        containerClassName="md:max-w-[860px]"
      />

      <section className="pt-6 md:pt-10">
        <Container className="md:max-w-[860px]">
          <ProseCard>
          <ProseHeading>General Information</ProseHeading>

          <ProseList>
            <li className="pl-1.5">
              VisaWadi provides visa application assistance for UAE residents. This
              covers document review, file preparation, cover letters and financial
              summaries, appointment booking at visa centres, and support until the
              embassy reaches a decision. Where a package includes a flight
              reservation, hotel booking, travel insurance or an itinerary, those
              documents are arranged on your behalf from the providers that issue
              them. VisaWadi is not the issuer or the insurer of record, and does
              not sell any of them as a standalone product. Flight reservations are
              issued by Dummy Ticket 365, never by VisaWadi.
            </li>
            <li className="pl-1.5">
              Our services are intended for legitimate use only. Misuse for fraudulent or illegal
              purposes is strictly prohibited and may result in legal action.
            </li>
            <li className="pl-1.5">
              These Terms & Conditions apply to all visitors, users, and customers of VisaWadi.
            </li>
          </ProseList>

          <ProseHeading>Use of Services</ProseHeading>

          <ProseList>
            <li className="pl-1.5">
              By using our website, you confirm that you are at least 18 years old or have
              parental/guardian consent.
            </li>
            <li className="pl-1.5">
              You agree to use our services only for lawful and legitimate purposes.
            </li>
            <li className="pl-1.5">
              Any flight or hotel reservation your application needs must come from the
              provider that issues it. We will review what you supply, but we do not
              issue it and we are not the seller of it.
            </li>
            <li className="pl-1.5">
              VisaWadi reserves the right to refuse service to users engaging in fraudulent,
              abusive, or illegal activities.
            </li>
          </ProseList>

          <ProseHeading>Payments & Refund Policy</ProseHeading>

          <ProseList>
            <li className="pl-1.5">
              All payments must be made through the secure payment options provided on our website.
            </li>
            <li className="pl-1.5">
              All payments are non-refundable except in cases of system failure or when the service
              is not delivered as described.
            </li>
            <li className="pl-1.5">
              If you experience any issue, you must contact us within 24 hours of purchase for
              review.
            </li>
          </ProseList>

          <ProseHeading>User Responsibilities</ProseHeading>

          <ProseList>
            <li className="pl-1.5">
              You are responsible for providing accurate and complete information when placing an
              order.
            </li>
            <li className="pl-1.5">
              VisaWadi is not responsible for consequences arising from incorrect or
              incomplete user information.
            </li>
            <li className="pl-1.5">
              You agree not to submit forged, altered or fraudulent documents. We will
              refuse to file any application we believe contains them.
            </li>
          </ProseList>

          <ProseHeading>Intellectual Property</ProseHeading>

          <ProseList>
            <li className="pl-1.5">
              All content on VisaWadi - including text, graphics, logos, and software - is
              owned by VisaWadi and protected by copyright law.
            </li>
            <li className="pl-1.5">
              You may not copy, reproduce, distribute, or create derivative works without written
              permission.
            </li>
          </ProseList>

          <ProseHeading>Disclaimer of Liability</ProseHeading>

          <ProseList>
            <li className="pl-1.5">
              VisaWadi does not guarantee visa approval or any outcome related to visa
              applications.
            </li>
            <li className="pl-1.5">
              We are not liable for direct, indirect, incidental, or consequential damages resulting
              from service use.
            </li>
            <li className="pl-1.5">
              It is your responsibility to ensure our documents meet the requirements of relevant
              authorities.
            </li>
          </ProseList>

          <ProseHeading>Privacy Policy</ProseHeading>

          <ProseList>
            <li className="pl-1.5">
              Your privacy is important to us. We only collect necessary information to process your
              order and deliver services.
            </li>
            <li className="pl-1.5">
              Full details are available in our
              <Link href="/privacy-policy" className={PROSE_LINK}>
                {' '}
                Privacy Policy
              </Link>
              .
            </li>
          </ProseList>

          <ProseHeading>Amendments</ProseHeading>

          <ProseList>
            <li className="pl-1.5">
              VisaWadi reserves the right to update or modify these Terms & Conditions
              without prior notice.
            </li>
            <li className="pl-1.5">
              Continued use of the website indicates acceptance of updated Terms.
            </li>
          </ProseList>

          <ProseHeading>Governing Law</ProseHeading>

          <ProseList>
            <li className="pl-1.5">
              These Terms & Conditions are governed by the laws of the United Arab Emirates.
            </li>
            <li className="pl-1.5">
              All disputes fall under the exclusive jurisdiction of UAE courts.
            </li>
          </ProseList>
          </ProseCard>
        </Container>
      </section>
    </>
  );
}
