import Link from 'next/link';
import Container from '@travel-suite/frontend-shared/components/shared/layout/Container';
import Button from '@/components/design-system/Button';
import { PROSE_LINK } from '@/components/design-system/Prose';
import { SUBHEADING } from '@/components/design-system/Shell';

export const metadata = {
  title: '404 — Page Not Found | VisaWadi',
  description: 'The page you were looking for could not be found.',
};

const HELPFUL = [
  { label: 'All destinations', href: '/uae' },
  { label: 'Visa check', href: '/visa-check' },
  { label: 'Blog', href: '/blog' },
  { label: 'About us', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

export default function NotFound() {
  return (
    <section className="pt-10 md:pt-[88px]">
      <Container className="md:max-w-[640px] md:text-center">
        <p className="text-[13px] font-semibold text-brand-600">404</p>
        <h1 className="mt-2 text-[30px] font-medium leading-[1.08] tracking-[-0.035em] text-ink md:text-[clamp(2rem,3.4vw,3rem)]">
          Page <span className="vw-serif text-brand-600">not found</span>
        </h1>
        <p className={`mt-3.5 md:mx-auto md:mt-5 md:max-w-[480px] ${SUBHEADING}`}>
          We couldn&apos;t find the page you were looking for. It may have been moved or renamed.
          Check the address, or start from one of the pages below.
        </p>

        <div className="mt-5 flex flex-col gap-2.5 md:mt-7 md:flex-row md:justify-center md:gap-3">
          <Button href="/">Back to home</Button>
          <Button href="/uae" variant="outline">
            Browse visas
          </Button>
        </div>

        <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-1 border-t border-line pt-5 md:mt-10 md:justify-center">
          {HELPFUL.map(({ label, href }) => (
            <li key={href}>
              <Link
                href={href}
                className={`inline-flex min-h-11 items-center text-[13.5px] md:text-[14.5px] ${PROSE_LINK}`}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
