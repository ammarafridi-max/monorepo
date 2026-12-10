import Container from '../../shared/layout/Container';
import PrimarySection from '../../shared/layout/PrimarySection';
import TestimonialCard from '../../cards/TestimonialCard';
import SectionTitle from '../../shared/layout/SectionTitle';

export default function Testimonials({
  title = 'Testimonials',
  subtitle = 'What our customers say about us',
  testimonials,
  sourceHref,
  sourceLabel,
}) {
  return (
    <PrimarySection className="py-section">
      <Container>
        <SectionTitle align="center" subtitle={subtitle} className="mb-10 md:mb-12">
          {title}
        </SectionTitle>
        <div className="flex gap-5 overflow-x-auto snap-x snap-mandatory md:grid md:grid-cols-3 md:gap-6 md:overflow-visible">
          {testimonials.map((test, i) => (
            <div key={i} className="min-w-[85%] snap-center md:min-w-0">
              <TestimonialCard
                quote={test.quote}
                name={test.name}
                location={test.location}
                stars={test.stars}
                plan={test.plan}
              />
            </div>
          ))}
        </div>
        {sourceHref && sourceLabel && (
          <p className="mt-8 text-center text-[15px]">
            <a
              href={sourceHref}
              target="_blank"
              rel="noopener"
              className="text-primary-700 font-medium hover:underline"
            >
              {sourceLabel}
            </a>
          </p>
        )}
      </Container>
    </PrimarySection>
  );
}
