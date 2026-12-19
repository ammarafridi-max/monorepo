import Container from "@travel-suite/frontend-shared/components/shared/layout/Container";

function stepNumber(index) {
  return String(index + 1).padStart(2, "0");
}

export default function VisaProcess({ steps = [], countryName }) {
  if (!steps.length) return null;

  return (
    <section id="process" className="mt-10 bg-navy text-white md:mt-[88px]">
      <Container className="py-10 md:py-[72px]">
        <div className="md:flex md:flex-wrap md:items-end md:justify-between md:gap-x-10 md:gap-y-4">
          <h2 className="text-2xl font-semibold tracking-[-0.03em] md:flex-[1_1_360px] md:text-[clamp(1.75rem,2.9vw,2.5rem)] md:font-medium md:leading-[1.08] md:tracking-[-0.035em]">
            {countryName ? `${countryName} visa ` : "Visa "}
            <span className="vw-serif text-brand-300">process</span>
          </h2>
        </div>

        <ol className="mt-5 md:mt-10 md:grid md:grid-cols-[repeat(auto-fit,minmax(180px,1fr))] md:gap-x-6 md:gap-y-8">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="flex gap-4 py-3.5 md:block md:border-t md:border-white/40 md:pb-0 md:pt-5"
            >
              <p
                aria-hidden="true"
                className="vw-serif w-11 shrink-0 text-[34px] leading-[0.95] text-brand-300 md:w-auto md:text-[38px] md:leading-none"
              >
                {stepNumber(index)}
              </p>
              <div className="min-w-0">
                <h3 className="text-base font-semibold leading-[1.25] md:mt-5 md:text-[17px]">
                  {step.title}
                </h3>
                {step.description && (
                  <p className="mt-1.5 text-[13.5px] leading-[1.55] text-on-navy md:mt-2.5 md:text-sm md:leading-[1.6]">
                    {step.description}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
