import Container from '@travel-suite/frontend-shared/components/shared/layout/Container';
import Button from '@/components/design-system/Button';
import { SUBHEADING } from '@/components/design-system/Shell';

export const metadata = {
  title: 'Offline',
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <section className="pt-10 md:pt-[88px]">
      <Container className="md:max-w-[560px] md:text-center">
        <h1 className="text-[30px] font-medium leading-[1.08] tracking-[-0.035em] text-ink md:text-[clamp(2rem,3.4vw,3rem)]">
          You are <span className="vw-serif text-brand-600">offline</span>
        </h1>
        <p className={`mt-3.5 md:mt-5 ${SUBHEADING}`}>
          Pages you have already opened are still available. Anything with a fee or a deadline on
          it needs a connection, because we will not show you a figure we cannot confirm is current.
        </p>
        <div className="mt-5 md:mt-7 md:flex md:justify-center">
          <Button href="/visa-check">Open the visa check</Button>
        </div>
      </Container>
    </section>
  );
}
