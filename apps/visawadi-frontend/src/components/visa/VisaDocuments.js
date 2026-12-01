import { Section, HEADING, SUBHEADING } from "@/components/design-system/Shell";
import Button from "@/components/design-system/Button";
import GuideLink from "@/components/visa/GuideLink";

export default function VisaDocuments({
  sections = [],
  countryName,
  guide,
  ctaText,
  onCtaClick,
}) {
  if (!sections.length) return null;
  const subject = countryName ? `${countryName} visa` : "visa";

  return (
    <Section id="documents" className="scroll-mt-4">
      <div className="md:flex md:flex-wrap md:items-end md:justify-between md:gap-x-10 md:gap-y-4">
        <h2 className={`${HEADING} md:flex-[1_1_360px]`}>
          {countryName ? `${countryName} visa document` : "Document"} requirements
        </h2>
        <p className={`mt-2 md:mt-0 md:max-w-[440px] md:flex-[1_1_340px] ${SUBHEADING}`}>
          Everything you need to prepare for a smooth application, organized by
          category.
        </p>
      </div>

      <ul className="mt-4 flex flex-col gap-3 md:mt-9 md:grid md:grid-cols-[repeat(auto-fit,minmax(280px,1fr))] md:items-start md:gap-4">
        {sections.map((section) => (
          <li
            key={section.title}
            className="rounded-card border border-line bg-surface p-5 md:p-6"
          >
            <h3 className="text-[17px] font-semibold tracking-[-0.02em] text-ink md:text-[19px]">
              {section.title}
            </h3>
            {section.intro && (
              <p className="mt-2 text-[13px] leading-[1.55] text-ink-body md:text-sm">
                {section.intro}
              </p>
            )}
            {section.items?.length > 0 && (
              <ul className="mt-4">
                {section.items.map((item) => (
                  <li
                    key={item}
                    className="border-t border-line-soft py-3 text-[13.5px] leading-[1.5] text-ink md:text-[14.5px]"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>

      <GuideLink
        guide={guide}
        label={`Read our guide on every document you need for a ${subject}`}
      />

      <div className="mt-4 flex flex-col gap-4 rounded-tile bg-brand-100 p-5 md:flex-row md:items-center md:justify-between md:px-7 md:py-5">
        <p className="text-sm font-medium leading-[1.5] text-ink md:text-[15px]">
          Missing a document on this list? Tell us on the call and we will work out
          what can replace it.
        </p>
        <Button type="button" variant="brand" onClick={onCtaClick} className="md:shrink-0">
          {ctaText}
        </Button>
      </div>
    </Section>
  );
}
