import SharedTestimonials from '@travel-suite/frontend-shared/components/sections/v1/Testimonials';
import { TRUSTPILOT_URL, testimonials } from '@/data/testimonials';

export default function Testimonials(props) {
  return (
    <SharedTestimonials
      {...props}
      testimonials={testimonials}
      sourceHref={TRUSTPILOT_URL}
      sourceLabel="Read all our reviews on Trustpilot"
    />
  );
}
