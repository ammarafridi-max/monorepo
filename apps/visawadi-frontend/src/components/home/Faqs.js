import Link from "next/link";
import Accordion from "@/components/design-system/Accordion";
import { Section, HEADING, SUBHEADING } from "@/components/design-system/Shell";

const LINK =
  "inline-flex min-h-11 items-center font-semibold text-brand-600 underline-offset-[5px] hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2";

export default function Faqs({ description, faqs = [], allHref }) {
  if (!faqs.length) return null;

  return (
    <Section id="faqs" containerClassName="md:max-w-[760px]">
      <div className="flex items-baseline justify-between gap-3 md:block md:text-center">
        <h2 className={HEADING}>
          <span className="max-md:sr-only">Frequently asked </span>
          <span className="max-md:inline-block max-md:first-letter:uppercase">
            questions
          </span>
        </h2>
        {allHref && (
          <Link href={allHref} className={`${LINK} text-[13.5px] md:hidden`}>
            All FAQs
          </Link>
        )}
        {description && (
          <p className={`mx-auto mt-4 hidden max-w-[560px] md:block ${SUBHEADING}`}>
            {description}
          </p>
        )}
      </div>

      <div className="mt-2 rounded-card border border-line bg-surface px-5 py-1 md:mt-9 md:px-7 md:py-1">
        {faqs.map((faq) => (
          <Accordion key={faq.question} question={faq.question}>
            {faq.answer}
          </Accordion>
        ))}
      </div>

      {allHref && (
        <p className="mt-5 hidden text-center md:block">
          <Link href={allHref} className={`${LINK} text-[15px] underline`}>
            Read all FAQs
          </Link>
        </p>
      )}
    </Section>
  );
}
