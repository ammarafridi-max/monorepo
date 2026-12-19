import Accordion from "@/components/design-system/Accordion";
import { Section, HEADING } from "@/components/design-system/Shell";

export default function VisaFaqs({ faqs = [], countryName }) {
  if (!faqs.length) return null;
  const subject = countryName ? `${countryName} visa` : "visa";

  return (
    <Section id="faq" containerClassName="md:max-w-[760px]" className="scroll-mt-4">
      <div className="md:text-center">
        <h2 className={HEADING}>
          {countryName ? `${countryName} visa: frequently` : "Frequently"} asked
          questions
        </h2>
      </div>

      <div className="mt-4 rounded-card border border-line bg-surface px-5 py-1 md:mt-9 md:px-7">
        {faqs.map((faq) => (
          <Accordion key={faq.question} question={faq.question}>
            {faq.answer}
          </Accordion>
        ))}
      </div>

    </Section>
  );
}
