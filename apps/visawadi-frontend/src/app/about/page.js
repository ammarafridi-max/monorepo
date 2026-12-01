import Link from "next/link";
import Container from "@travel-suite/frontend-shared/components/shared/layout/Container";
import { getPublicVisasForResidenceApi } from "@travel-suite/frontend-shared/services/apiVisa";
import Button from "@/components/design-system/Button";
import PageHeader from "@/components/design-system/PageHeader";
import {
  PROSE_LINK,
  PROSE_TEXT,
  ProseCard,
  ProseHeading,
  ProseList,
} from "@/components/design-system/Prose";
import {
  SITE_URL,
  buildBreadcrumbList,
  buildFAQPage,
  buildGraph,
  buildOrganization,
  buildWebPage,
  buildWebsite,
} from "@/lib/schema";
import { DEFAULT_COUNTRY } from "@/config/countries";
import { EMAIL, WHATSAPP_URL } from "@/config/contact";

const CANONICAL = `${SITE_URL}/about`;
const TITLE = "About Us: Visa Assistance in Dubai";
const DESCRIPTION =
  "VisaWadi is a Dubai team that prepares visa applications for UAE residents: Schengen, UK, US, Canada and Saudi. Every document checked, filed at VFS Global or BLS International.";

export const revalidate = 300;

export const metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: CANONICAL },
  openGraph: {
    url: CANONICAL,
    title: TITLE,
    description: DESCRIPTION,
    images: [`${SITE_URL}/og-image.png`],
  },
  twitter: { card: "summary_large_image", images: [`${SITE_URL}/og-image.png`] },
};

const BREADCRUMB = [
  { label: "Home", path: "/" },
  { label: "About us", path: "/about" },
];

const ABOUT_FAQS = [
  {
    question: "Is VisaWadi part of an embassy or a visa centre?",
    answer:
      "No. VisaWadi is a private visa assistance service. Embassies decide every application, and VFS Global and BLS International run the appointment centres where you submit it. We prepare your file, book the appointment and follow the application until there is a decision.",
  },
  {
    question: "Who can use VisaWadi?",
    answer:
      "Anyone living in the UAE on a valid residence visa, whatever their nationality. The Saudi tourist eVisa we file is for GCC residents. If you are not sure whether your passport needs a visa at all, the visa checker answers that in a few seconds.",
  },
];

const HOW_IT_WORKS = [
  "You tell us where you are going, when, and anything unusual about your situation. The first consultation is free.",
  "A specialist builds your file: checklist, cover letter, financial summary, and a review of every document against what the embassy is asking for right now.",
  "We book your appointment, brief you on what happens on the day, and track the application until your passport is back.",
];

function cheapestPrice(visa) {
  const prices = (visa.packages ?? [])
    .map((p) => Number(p.price))
    .filter((n) => Number.isFinite(n) && n > 0);
  return prices.length ? Math.min(...prices) : null;
}

export default async function AboutPage() {
  const res = await getPublicVisasForResidenceApi(DEFAULT_COUNTRY.code).catch(() => null);
  const visas = (Array.isArray(res) ? res : res?.data || [])
    .map((v) => ({ slug: v.slug, name: v.countryName, from: cheapestPrice(v) }))
    .filter((v) => v.slug && v.from)
    .sort((a, b) => a.from - b.from || a.name.localeCompare(b.name));

  const graph = buildGraph([
    buildOrganization(),
    buildWebsite(),
    {
      ...buildWebPage({ canonical: CANONICAL, title: TITLE, description: DESCRIPTION }),
      "@type": "AboutPage",
    },
    buildFAQPage({
      canonical: CANONICAL,
      title: "About VisaWadi",
      description: DESCRIPTION,
      faqs: ABOUT_FAQS,
    }),
    buildBreadcrumbList({ items: [{ label: "About Us", path: "/about" }] }),
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
      />

      <PageHeader
        breadcrumbPaths={BREADCRUMB}
        title="About "
        titleAccent="VisaWadi"
        lede="VisaWadi is a Dubai-based team that does one thing: we prepare visa applications for UAE residents, check every document before it goes in, and stay on the file until there is a decision."
        containerClassName="md:max-w-[860px]"
      />

      <section className="pt-6 md:pt-10">
        <Container className="md:max-w-[860px]">
          <ProseCard className={PROSE_TEXT}>
            <ProseHeading>What is VisaWadi?</ProseHeading>
            <p className="mt-3 md:mt-4">
              VisaWadi is a visa assistance service for people living in the UAE.
              Most refusals come down to document errors that were preventable, so a
              specialist reviews your file against what the embassy is asking for
              right now, writes the cover letter and financial summary, books your
              appointment at VFS Global or BLS International, and follows the
              application until your passport is back in your hands.
            </p>

            <ProseHeading>Which visas do we handle?</ProseHeading>
            {visas.length ? (
              <ul className="mt-3 flex flex-col gap-2 md:mt-4">
                {visas.map((v) => (
                  <li key={v.slug}>
                    <Link href={`/${DEFAULT_COUNTRY.slug}/visa/${v.slug}`} className={PROSE_LINK}>
                      {v.name} visa
                    </Link>
                    {`, from ${DEFAULT_COUNTRY.currency} ${v.from.toLocaleString("en-US")}`}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 md:mt-4">
                Schengen, the UK, the US, Canada and Saudi Arabia, plus France,
                Germany, Greece, Italy and Spain handled individually.{" "}
                <Link href={`/${DEFAULT_COUNTRY.slug}`} className={PROSE_LINK}>
                  See every visa we handle
                </Link>
                .
              </p>
            )}
            <p className="mt-3">
              Embassy and visa centre fees are shown separately and passed through at
              cost. We never mark them up.
            </p>

            <ProseHeading>How does it work?</ProseHeading>
            <ProseList>
              {HOW_IT_WORKS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ProseList>

            <ProseHeading>Where is your application filed?</ProseHeading>
            <p className="mt-3 md:mt-4">
              Most Schengen countries, the UK and Canada take applications through
              VFS Global centres in Dubai and Abu Dhabi. Spain uses BLS International.
              US visas go through the US Embassy in Abu Dhabi and the Consulate in
              Dubai, and the Saudi tourist eVisa is filed online.
              We know what each counter expects and build the file to match it.
            </p>

            <ProseHeading>What comes with a Schengen package?</ProseHeading>
            <p className="mt-3 md:mt-4">
              Every Schengen package includes the flight reservation, hotel booking,
              travel insurance and day-by-day itinerary your consulate expects, so the
              documents arrive with the rest of your file. We are not the issuer of
              any of them: they are arranged on your behalf from the providers that
              issue them, and we do not sell them as standalone products.
            </p>

            <ProseHeading>What we can and cannot promise</ProseHeading>
            <p className="mt-3 md:mt-4">
              No one can promise an approval, because that decision belongs to the
              embassy. What we control is the file: complete documents in the right
              format, with a financial story that holds together. If you have been
              refused before, we start from the refusal notice and rebuild the
              application around the stated grounds. And you are matched with a
              specialist who speaks your language.
            </p>

            <ProseHeading>How to reach us</ProseHeading>
            <p className="mt-3 md:mt-4">
              We are a small team based in Al Mamzar, Dubai. Most clients never need to
              visit: everything up to the appointment can be handled online, and we
              usually reply within three minutes during business hours.{" "}
              {WHATSAPP_URL ? (
                <a href={WHATSAPP_URL} className={PROSE_LINK} target="_blank" rel="noopener noreferrer">
                  Message us on WhatsApp
                </a>
              ) : (
                <a href={`mailto:${EMAIL}`} className={PROSE_LINK}>
                  Email us
                </a>
              )}{" "}
              and tell us where you are going.
            </p>

            {ABOUT_FAQS.map((faq) => (
              <div key={faq.question}>
                <ProseHeading>{faq.question}</ProseHeading>
                <p className="mt-3 md:mt-4">{faq.answer}</p>
              </div>
            ))}
          </ProseCard>

          <div className="mt-5 flex flex-col gap-2.5 md:mt-7 md:flex-row md:gap-3">
            <Button href={`/${DEFAULT_COUNTRY.slug}`}>See the visas we handle</Button>
            <Button href="/contact" variant="outline">
              Contact us
            </Button>
          </div>
        </Container>
      </section>
    </>
  );
}
