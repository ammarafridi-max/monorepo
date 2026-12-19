import { Star } from "lucide-react";
import Container from "@travel-suite/frontend-shared/components/shared/layout/Container";
import { Section, SectionHeading } from "@/components/design-system/Shell";
import TestimonialText from "@/components/home/TestimonialText";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2";

function Stars({ rating = 5 }) {
  const filled = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
  return (
    <span
      role="img"
      aria-label={`Rated ${filled} out of 5`}
      className="flex gap-[3px] text-brand-600"
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={16}
          strokeWidth={1.6}
          aria-hidden="true"
          fill={n <= filled ? "currentColor" : "none"}
        />
      ))}
    </span>
  );
}

function Author({ testimonial }) {
  const meta = [testimonial.nationality, testimonial.visaType]
    .filter(Boolean)
    .join(" · ");
  const initials =
    testimonial.initials || (testimonial.name || "?").slice(0, 2).toUpperCase();

  return (
    <figcaption className="mt-auto flex items-center gap-3 pt-5">
      <span
        aria-hidden="true"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[13px] font-semibold text-brand-600"
      >
        {initials}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-ink">{testimonial.name}</span>
        {meta && <span className="block text-[13px] text-ink-body">{meta}</span>}
      </span>
    </figcaption>
  );
}

export default function Testimonials({
  heading,
  description,
  testimonials = [],
  reviewsHref,
  reviewsLabel = "Read all reviews",
}) {
  if (!testimonials.length) return null;

  return (
    <Section bare>
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-1">
          <SectionHeading title={heading} description={description} />
          {reviewsHref && (
            <a
              href={reviewsHref}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-semibold text-brand-600 transition-colors hover:text-brand-800 md:text-[14.5px] ${FOCUS}`}
            >
              {reviewsLabel}
              <span aria-hidden="true">→</span>
            </a>
          )}
        </div>

        <ul className="vw-swipe mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 max-md:-mx-[5vw] max-md:scroll-pl-[5vw] max-md:px-[5vw] md:mt-8 md:flex-wrap md:gap-4 md:overflow-visible md:p-0">
          {testimonials.map((t) => (
            <li
              key={`${t.name}-${t.quote.slice(0, 24)}`}
              className="flex w-[296px] shrink-0 snap-start md:w-auto md:shrink md:flex-[1_1_280px]"
            >
              <figure className="flex w-full flex-col rounded-tile border border-line bg-surface p-[22px] md:rounded-card md:p-7">
                <Stars rating={t.rating} />
                <TestimonialText
                  text={t.quote}
                  className="mt-4 text-sm leading-[1.6] text-ink-quote md:text-[15.5px] md:leading-[1.65]"
                />
                <Author testimonial={t} />
              </figure>
            </li>
          ))}
        </ul>
      </Container>
    </Section>
  );
}
