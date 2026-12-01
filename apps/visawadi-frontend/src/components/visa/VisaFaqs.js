import Accordion from "@/components/design-system/Accordion";
import { Section, HEADING, SUBHEADING } from "@/components/design-system/Shell";
import GuideLink from "@/components/visa/GuideLink";

export default function VisaFaqs({ faqs = [], countryName, guide }) {
  if (!faqs.length) return null;
  const subject = countryName ? `${countryName} visa` : "visa";

  return (
    <Section id="faq" containerClassName="md:max-w-[760px]" className="scroll-mt-4">
      <div className="md:text-center">
        <h2 className={HEADING}>
          {countryName ? `${countryName} visa: frequently` : "Frequently"} asked
          questions
        </h2>
        <p className={`mt-2 md:mx-auto md:mt-4 md:max-w-[560px] ${SUBHEADING}`}>
          Common questions about {subject}s. If you don&apos;t see your question, get
          in touch and our specialists respond within minutes.
        </p>
      </div>

      <div className="mt-4 rounded-card border border-line bg-surface px-5 py-1 md:mt-9 md:px-7">
        {faqs.map((faq) => (
          <Accordion key={faq.question} question={faq.question}>
            {faq.answer}
          </Accordion>
        ))}
      </div>

      <GuideLink
        guide={guide}
        label={`Read our complete ${subject} guide`}
        className="md:text-center"
      />
    </Section>
  );
}
