import Container from "@travel-suite/frontend-shared/components/shared/layout/Container";
import { Section, SectionHeading } from "@/components/design-system/Shell";
import TestimonialText from "@/components/home/TestimonialText";

function Author({ testimonial, divided = false }) {
  const meta = [testimonial.nationality, testimonial.visaType]
    .filter(Boolean)
    .join(" · ");
  const initials =
    testimonial.initials || (testimonial.name || "?").slice(0, 2).toUpperCase();

  return (
    <figcaption
      className={`mt-auto flex items-center gap-3 pt-[18px] md:gap-3.5 ${
        divided ? "md:mt-6 md:border-t md:border-line-soft md:pt-5" : "md:mt-7 md:pt-0"
      }`}
    >
      <span
        aria-hidden="true"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-600 md:h-10 md:w-10 md:text-[13px]"
      >
        {initials}
      </span>
      <span className="min-w-0">
        <span className="block text-[13.5px] font-semibold text-ink md:text-sm">
          {testimonial.name}
        </span>
        {meta && (
          <span className="block text-[11.5px] text-ink-body md:text-[13px]">
            {meta}
          </span>
        )}
      </span>
    </figcaption>
  );
}

function shortestFirst(testimonials) {
  const featured = testimonials.reduce(
    (shortest, t) => (t.quote.length < shortest.quote.length ? t : shortest),
    testimonials[0],
  );
  return [featured, ...testimonials.filter((t) => t !== featured)];
}

export default function Testimonials({ heading, description, testimonials = [] }) {
  if (!testimonials.length) return null;

  const ordered = shortestFirst(testimonials);

  return (
    <Section bare>
      <Container>
        <SectionHeading title={heading} description={description} />

        <ul className="vw-swipe mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 max-md:-mx-[5vw] max-md:scroll-pl-[5vw] max-md:px-[5vw] md:mt-9 md:flex-wrap md:items-start md:gap-4 md:overflow-visible md:p-0">
          {ordered.map((t, index) => {
            const featured = index === 0;
            return (
              <li
                key={`${t.name}-${t.quote.slice(0, 24)}`}
                className={`flex w-[296px] shrink-0 snap-start md:w-auto md:shrink ${
                  featured ? "md:basis-full" : "md:flex-[1_1_300px]"
                }`}
              >
                <figure
                  className={`flex w-full flex-col rounded-tile border border-line bg-surface p-[22px] md:rounded-card ${
                    featured ? "md:p-9" : "md:p-6"
                  }`}
                >
                  <p
                    aria-hidden="true"
                    className="vw-serif text-5xl leading-[0.7] text-brand-600 md:hidden"
                  >
                    “
                  </p>
                  <TestimonialText
                    text={t.quote}
                    className={`mt-1.5 text-sm leading-[1.6] text-ink-quote md:mt-0 md:before:content-['“'] md:after:content-['”'] ${
                      featured
                        ? "md:max-w-[760px] md:text-[clamp(1.125rem,1.8vw,1.5rem)] md:font-medium md:leading-[1.4] md:tracking-[-0.02em] md:text-ink"
                        : "md:text-[15px] md:leading-[1.65]"
                    }`}
                  />
                  <Author testimonial={t} divided={!featured} />
                </figure>
              </li>
            );
          })}
        </ul>
      </Container>
    </Section>
  );
}
