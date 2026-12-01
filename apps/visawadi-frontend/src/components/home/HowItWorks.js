import Button from "@/components/design-system/Button";
import { Section, SectionHeading } from "@/components/design-system/Shell";

function stepNumber(index) {
  return String(index + 1).padStart(2, "0");
}

export default function HowItWorks({ heading, description, steps = [], action }) {
  return (
    <Section id="how-it-works" className="scroll-mt-4">
      <SectionHeading align="center" title={heading} description={description} />

      <div className="mt-4 rounded-card border border-line bg-surface px-5 py-1 md:mt-9 md:rounded-none md:border-0 md:bg-transparent md:p-0">
        <ol className="md:grid md:grid-cols-3 md:gap-4">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="flex gap-4 border-b border-line-soft py-5 md:block md:rounded-card md:border md:border-line md:bg-surface md:p-6"
            >
              <p
                aria-hidden="true"
                className="vw-serif w-11 shrink-0 text-[34px] leading-[0.95] text-brand-600 md:w-auto md:text-4xl md:leading-none"
              >
                {stepNumber(index)}
              </p>
              <div className="min-w-0">
                <h3 className="text-base font-semibold tracking-[-0.015em] text-ink md:mt-5 md:text-lg md:tracking-[-0.02em]">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-[1.55] text-ink-body md:mt-2 md:text-[14.5px] md:leading-[1.6]">
                  {step.text}
                </p>
              </div>
            </li>
          ))}
        </ol>

        {action && (
          <Button href={action.href} variant="brand" className="my-4 md:hidden">
            {action.label}
          </Button>
        )}
      </div>
    </Section>
  );
}
