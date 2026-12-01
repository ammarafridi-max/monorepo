import Image from "next/image";
import Button, { buttonClass } from "@/components/design-system/Button";
import Container from "@travel-suite/frontend-shared/components/shared/layout/Container";
import WhatsAppLink from "@/components/layout/WhatsAppLink";

export default function FinalCta({ titleLead, titleAccent, text, primary, secondary }) {
  return (
    <section className="pt-10 md:pt-[88px]">
      <Container>
        <div className="relative overflow-hidden rounded-card bg-navy px-5 pb-5 pt-9 text-center text-white md:rounded-panel md:px-8 md:py-[72px]">
          <Image
            src="/home-closing-2026.jpg"
            alt=""
            fill
            sizes="(min-width: 1024px) 80vw, 90vw"
            className="object-cover"
          />
          <span aria-hidden="true" className="absolute inset-0 bg-navy/80" />

          <div className="relative">
            <h2 className="mx-auto max-w-[600px] text-[28px] font-medium leading-[1.08] tracking-[-0.03em] md:text-[clamp(1.75rem,3vw,2.625rem)] md:leading-[1.08] md:tracking-[-0.035em]">
              {titleLead}
              <span className="vw-serif text-brand-200">{titleAccent}</span>
            </h2>
            <p className="mx-auto mt-3 max-w-[480px] text-[13.5px] leading-[1.6] text-on-navy-strong md:mt-4 md:text-base md:leading-[1.65]">
              {text}
            </p>
            <div className="mt-[22px] flex flex-col items-center justify-center gap-2.5 md:mt-7 md:flex-row md:gap-3">
              <Button href={primary.href} variant="light">
                {primary.label}
              </Button>
              {secondary &&
                (secondary.external ? (
                  <WhatsAppLink
                    href={secondary.href}
                    className={buttonClass({ variant: "outline-light" })}
                  >
                    {secondary.label}
                  </WhatsAppLink>
                ) : (
                  <Button href={secondary.href} variant="outline-light">
                    {secondary.label}
                  </Button>
                ))}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
