import Container from '@travel-suite/frontend-shared/components/shared/layout/Container';
import PageHeader from '@/components/design-system/PageHeader';
import { ProseCard, ProseHeading, ProseList } from '@/components/design-system/Prose';
import { buildMetadata } from '@/lib/schema';

export const pageData = {
  meta: {
    title: 'Privacy Policy',
    description:
      'Read the official Privacy Policy of VisaWadi to understand how we collect, protect, and use your personal data.',
    canonical: 'https://www.visawadi.com/privacy-policy',
  },
  breadcrumb: [
    { label: 'Home', path: '/' },
    { label: 'Privacy Policy', path: '/privacy-policy' },
  ],
  sections: {
    hero: {
      title: 'Privacy Policy',
      subtitle:
        'At VisaWadi, your privacy is extremely important to us. This Privacy Policy explains how we collect, use, store, and protect your personal information when you use our website (https://www.visawadi.com) and our services.',
      points: ['No Data Selling', 'Secure Storage', 'Your Rights Protected', 'UAE Governed'],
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
          <ProseHeading>Information We Collect</ProseHeading>

          <ProseList>
            <li className="pl-1.5">
              We collect personal information that you provide when placing an order, including your
              name, email address, phone number, and booking details.
            </li>
            <li className="pl-1.5">
              Payment information is processed securely by third-party payment gateways and is not
              stored on our servers.
            </li>
            <li className="pl-1.5">
              We may also collect non-personal data such as IP address, browser type, and device
              information for analytics and website improvement.
            </li>
          </ProseList>

          <ProseHeading>How We Use Your Information</ProseHeading>

          <ProseList>
            <li className="pl-1.5">To process your order and deliver the services you requested.</li>
            <li className="pl-1.5">
              To communicate with you regarding your booking, updates, or support requests.
            </li>
            <li className="pl-1.5">
              To improve our website, services, performance, and overall user experience through
              analytics.
            </li>
          </ProseList>

          <ProseHeading>Cookies, Analytics &amp; Session Recording</ProseHeading>

          <ProseList>
            <li className="pl-1.5">
              We use cookies and third-party analytics tools, such as Google Analytics, to understand
              how visitors use our website and to improve our services.
            </li>
            <li className="pl-1.5">
              We also use Microsoft Clarity to understand how visitors interact with our pages.
              Clarity may record anonymised session data, such as pages visited, clicks, taps,
              scrolling and mouse movement, and produce aggregated heatmaps. It masks the text you
              type into form fields by default, including contact, passport and payment details. We
              use this data only in aggregate to improve usability, never to identify you personally.
            </li>
            <li className="pl-1.5">
              Microsoft describes how Clarity handles this data in its privacy statement
              (https://privacy.microsoft.com/privacystatement). You can also limit collection by
              enabling &quot;Do Not Track&quot; in your browser.
            </li>
          </ProseList>

          <ProseHeading>Sharing Your Information</ProseHeading>

          <ProseList>
            <li className="pl-1.5">
              We do not sell, rent, or trade your personal information with third parties.
            </li>
            <li className="pl-1.5">
              Information may be shared only with trusted third parties such as payment processors
              or service providers strictly for fulfilling your order.
            </li>
            <li className="pl-1.5">
              We may disclose information if required to do so by law or governmental authority.
            </li>
          </ProseList>

          <ProseHeading>Data Security</ProseHeading>

          <ProseList>
            <li className="pl-1.5">
              We implement appropriate security measures to protect your personal information from
              unauthorized access, alteration, or disclosure.
            </li>
            <li className="pl-1.5">
              However, no method of data transmission over the internet is completely secure;
              therefore absolute security cannot be guaranteed.
            </li>
          </ProseList>

          <ProseHeading>Your Rights</ProseHeading>

          <ProseList>
            <li className="pl-1.5">
              You have the right to access, correct, or request deletion of your personal data by
              contacting us at info@visawadi.com.
            </li>
            <li className="pl-1.5">
              You may opt out of marketing communications at any time by using the unsubscribe link
              in our emails.
            </li>
          </ProseList>

          <ProseHeading>Changes to This Privacy Policy</ProseHeading>

          <ProseList>
            <li className="pl-1.5">
              VisaWadi reserves the right to update or modify this Privacy Policy at any
              time without prior notice.
            </li>
            <li className="pl-1.5">
              Any changes become effective immediately upon posting on our website.
            </li>
          </ProseList>

          <ProseHeading>Contact Us</ProseHeading>

          <ProseList>
            <li className="pl-1.5">
              If you have any questions or concerns regarding this Privacy Policy, please contact
              us:
            </li>
            <li className="pl-1.5">Email: info@visawadi.com</li>
            <li className="pl-1.5">
              Address: Abraj Al Mamzar, Al Mamzar, Dubai, United Arab Emirates
            </li>
          </ProseList>
          </ProseCard>
        </Container>
      </section>
    </>
  );
}
