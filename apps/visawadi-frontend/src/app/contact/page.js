import Container from "@travel-suite/frontend-shared/components/shared/layout/Container";
import Button, { buttonClass } from "@/components/design-system/Button";
import PageHeader from "@/components/design-system/PageHeader";
import { PROSE_LINK, PROSE_TEXT, ProseCard } from "@/components/design-system/Prose";
import WhatsAppLink from "@/components/layout/WhatsAppLink";
import SocialLinks from "@travel-suite/frontend-shared/components/ui/v2/SocialLinks";
import {
  EMAIL,
  WHATSAPP_URL,
  ADDRESS,
  GMB_URL,
  SOCIALS,
} from "@/config/contact";
import {
  buildBreadcrumbList,
  buildGraph,
  buildOrganization,
  buildWebPage,
  buildWebsite,
} from "@/lib/schema";

const CANONICAL = "https://www.visawadi.com/contact";

export const metadata = {
  title: "Contact Us",
  description:
    "Get in touch with VisaWadi. Email info@visawadi.com or WhatsApp our team for help with a Schengen, UK, US or Canada visa application from the UAE.",
  alternates: { canonical: "https://www.visawadi.com/contact" },
  openGraph: {
    url: "https://www.visawadi.com/contact",
    title: "Contact Us",
    description:
      "Get in touch with VisaWadi. Email info@visawadi.com or WhatsApp our team for help with your visa application.",
    images: ["https://www.visawadi.com/og-image.png"],
  },
  twitter: { card: "summary_large_image", images: ["https://www.visawadi.com/og-image.png"] },
};

const BREADCRUMB = [
  { label: "Home", path: "/" },
  { label: "Contact us", path: "/contact" },
];

export default function ContactPage() {
  const graph = buildGraph([
    buildOrganization(),
    buildWebsite(),
    {
      ...buildWebPage({
        canonical: CANONICAL,
        title: "Contact VisaWadi",
        description: metadata.description,
      }),
      "@type": "ContactPage",
    },
    buildBreadcrumbList({ items: [{ label: "Contact Us", path: "/contact" }] }),
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
      />

      <PageHeader
        breadcrumbPaths={BREADCRUMB}
        title="Contact "
        titleAccent="us"
        lede="The fastest way to reach us is email or WhatsApp. We answer both."
        containerClassName="md:max-w-[860px]"
      />

      <section className="pt-6 md:pt-10">
        <Container className="md:max-w-[860px]">
          <ProseCard>
            <p className={PROSE_TEXT}>
              For questions about an application already with us, include your
              application reference. For a new one, tell us what you are applying
              for, where you are applying from, and when you plan to travel.
            </p>

            <div className="mt-5 flex flex-col gap-2.5 md:mt-7 md:flex-row md:gap-3">
              {WHATSAPP_URL && (
                <WhatsAppLink href={WHATSAPP_URL} className={buttonClass()}>
                  Chat on WhatsApp
                </WhatsAppLink>
              )}
              <Button href={`mailto:${EMAIL}`} variant="outline">
                Email {EMAIL}
              </Button>
            </div>
          </ProseCard>

          <div className="mt-3 grid gap-3 md:mt-4 md:grid-cols-2 md:gap-4">
            {ADDRESS ? (
              <div className="rounded-card border border-line bg-surface px-5 py-5 md:px-7 md:py-7">
                <h2 className="text-[15px] font-semibold text-ink md:text-base">Our office</h2>
                <address className={`mt-2 not-italic ${PROSE_TEXT}`}>{ADDRESS}</address>
                {GMB_URL ? (
                  <a
                    href={GMB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`mt-1 inline-flex min-h-11 items-center text-[13.5px] md:text-[14.5px] ${PROSE_LINK}`}
                  >
                    View on Google Maps
                  </a>
                ) : null}
              </div>
            ) : null}

            <div className="rounded-card border border-line bg-surface px-5 py-5 md:px-7 md:py-7">
              <h2 className="text-[15px] font-semibold text-ink md:text-base">Follow us</h2>
              <div className="mt-3">
                <SocialLinks socials={SOCIALS} tone="light" />
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
