import Image from "next/image";
import Button from "@/components/design-system/Button";
import Container from "@travel-suite/frontend-shared/components/shared/layout/Container";
import VisaCheckerCard from "@/components/home/VisaCheckerCard";

export default function Hero({ titleLead, titleAccent, lede, primary, secondary }) {
  return (
    <>
      <section className="pt-3 md:pt-0">
        <Container>
          <div className="relative flex min-h-[470px] flex-col justify-end overflow-hidden rounded-card bg-navy px-5 py-6 text-white md:min-h-[520px] md:justify-center md:rounded-panel md:px-[clamp(24px,5vw,64px)] md:pb-[130px] md:pt-14">
            <Image
              src="/home-hero-2026.jpg"
              alt=""
              fill
              priority
              sizes="(min-width: 1024px) 80vw, 90vw"
              className="object-cover"
            />
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,21,48,0.25)_0%,rgba(11,21,48,0.7)_45%,rgba(11,21,48,0.95)_100%)] md:bg-[linear-gradient(90deg,rgba(11,21,48,0.92)_0%,rgba(11,21,48,0.72)_45%,rgba(11,21,48,0.15)_100%)]"
            />

            <div className="relative md:max-w-[560px]">
              <h1 className="text-[32px] font-medium leading-[1.06] tracking-[-0.035em] md:text-[clamp(2.125rem,3.9vw,3.375rem)] md:leading-[1.05] md:tracking-[-0.04em]">
                {titleLead}
                <span className="vw-serif text-brand-200">{titleAccent}</span>
              </h1>
              <p className="mt-3.5 text-sm leading-[1.55] text-on-navy-strong md:mt-5 md:max-w-[480px] md:text-base md:leading-[1.65]">
                {lede}
              </p>
              <div className="mt-5 flex flex-wrap gap-3 md:mt-7">
                <Button href={primary.href} variant="light">
                  {primary.label}
                </Button>
                <Button
                  href={secondary.href}
                  variant="outline-light"
                  className="max-md:hidden"
                >
                  {secondary.label}
                </Button>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="relative pt-3 md:-mt-20 md:pt-0">
        <Container>
          <VisaCheckerCard heading="Do you need a visa?" className="md:mx-6 md:shadow-panel" />
        </Container>
      </section>
    </>
  );
}
