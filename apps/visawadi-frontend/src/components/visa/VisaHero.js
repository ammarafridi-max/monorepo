import Image from "next/image";
import { Check } from "lucide-react";
import Container from "@travel-suite/frontend-shared/components/shared/layout/Container";
import Breadcrumbs from "@/components/design-system/Breadcrumbs";
import Button from "@/components/design-system/Button";

export default function VisaHero({
  breadcrumbPaths = [],
  headline,
  subheadline,
  ctaText,
  imageUrl,
  imageAlt,
  trustItems = [],
  fromPrice,
  currency = "AED",
  onCtaClick,
}) {
  return (
    <section className="pt-4 md:pt-6">
      <Container className="md:flex md:items-center md:gap-14">
        <div className="md:flex-[1.1_1_0%]">
          <Breadcrumbs paths={breadcrumbPaths} />

          <h1 className="mt-2 text-[32px] font-medium leading-[1.06] tracking-[-0.035em] text-ink md:mt-5 md:text-[clamp(2.125rem,3.9vw,3.375rem)] md:leading-[1.05] md:tracking-[-0.04em]">
            {headline}
          </h1>
          {subheadline && (
            <p className="mt-3.5 text-sm leading-[1.6] text-ink-body md:mt-5 md:max-w-[520px] md:text-base md:leading-[1.65]">
              {subheadline}
            </p>
          )}

          <div className="mt-5 flex flex-wrap gap-3 md:mt-7">
            <Button type="button" onClick={onCtaClick}>
              {ctaText}
            </Button>
            <Button href="#packages" variant="outline" className="max-md:hidden">
              View packages
            </Button>
          </div>

          {trustItems.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[12.5px] font-medium text-ink-soft md:mt-8 md:text-sm">
              {trustItems.map(({ label }) => (
                <li key={label} className="inline-flex items-center gap-2">
                  <Check
                    size={16}
                    strokeWidth={2.4}
                    aria-hidden="true"
                    className="text-brand-600"
                  />
                  {label}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="relative mt-6 md:mt-0 md:flex-[1_1_0%]">
          <div className="relative h-[240px] overflow-hidden rounded-card bg-brand-100 md:h-[420px] md:rounded-panel">
            {imageUrl && (
              <Image
                src={imageUrl}
                alt={imageAlt}
                fill
                priority
                sizes="(min-width: 768px) 40vw, 90vw"
                className="object-cover"
              />
            )}
          </div>
          {fromPrice != null && (
            <div className="absolute bottom-4 left-4 rounded-[18px] bg-surface px-[18px] py-3.5 shadow-sheet md:bottom-5 md:left-5">
              <p className="text-[11.5px] font-medium text-ink-body md:text-[13px]">
                Packages from
              </p>
              <p className="text-[22px] font-medium tracking-[-0.03em] text-ink md:text-[26px]">
                {currency} {Number(fromPrice).toLocaleString()}
              </p>
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}
