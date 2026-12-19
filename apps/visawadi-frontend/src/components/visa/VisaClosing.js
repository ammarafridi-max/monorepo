import Image from "next/image";
import Container from "@travel-suite/frontend-shared/components/shared/layout/Container";
import Button, { buttonClass } from "@/components/design-system/Button";
import WhatsAppIcon from "@/components/layout/WhatsAppIcon";
import WhatsAppLink from "@/components/layout/WhatsAppLink";

export default function VisaClosing({ headline, ctaText, onCtaClick, whatsappUrl }) {
  if (!headline && !ctaText) return null;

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
            {headline && (
              <h2 className="mx-auto max-w-[640px] text-[28px] font-medium leading-[1.08] tracking-[-0.03em] md:text-[clamp(1.75rem,3vw,2.625rem)]">
                {headline}
              </h2>
            )}
            <p className="mx-auto mt-3 max-w-[480px] text-[13.5px] leading-[1.6] text-on-navy-strong md:mt-4 md:text-base md:leading-[1.65]">
              Our specialists are available 7 days a week. Get a free consultation
              before you commit.
            </p>
            <div className="mt-[22px] flex flex-col items-center justify-center gap-2.5 md:mt-7 md:flex-row md:gap-3">
              <Button type="button" variant="light" onClick={onCtaClick}>
                {ctaText || "Apply now"}
              </Button>
              {whatsappUrl && (
                <WhatsAppLink
                  href={whatsappUrl}
                  className={buttonClass({ variant: "outline-light" })}
                >
                  <WhatsAppIcon size={18} />
                  Chat on WhatsApp
                </WhatsAppLink>
              )}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
