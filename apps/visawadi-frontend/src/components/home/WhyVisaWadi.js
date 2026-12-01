import Image from "next/image";
import { Check } from "lucide-react";
import { Section } from "@/components/design-system/Shell";

const PHOTO_ALT =
  "A couple reviewing their application papers with a visa specialist";

export default function WhyVisaWadi({ titleLead, titleAccent, intro, items = [] }) {
  return (
    <Section>
      <div className="md:flex md:flex-wrap md:gap-4">
        <div className="relative hidden min-h-[420px] overflow-hidden rounded-card bg-brand-100 md:block md:flex-[1_1_300px]">
          <Image
            src="/happy-traveler1.webp"
            alt={PHOTO_ALT}
            fill
            sizes="(min-width: 768px) 40vw, 0px"
            className="object-cover object-[center_20%]"
          />
        </div>

        <div className="md:flex md:flex-[1.6_1_440px] md:flex-col md:gap-4">
          <div className="overflow-hidden rounded-card bg-navy text-white">
            <div className="relative h-[220px] md:hidden">
              <Image
                src="/happy-traveler1.webp"
                alt={PHOTO_ALT}
                fill
                sizes="(min-width: 768px) 0px, 100vw"
                className="object-cover object-[center_22%]"
              />
            </div>
            <div className="px-5 pb-[26px] pt-6 md:p-8">
              <h2 className="text-2xl font-medium leading-[1.12] tracking-[-0.03em] md:text-[clamp(1.5rem,2.5vw,2.125rem)] md:leading-[1.12] md:tracking-[-0.035em]">
                {titleLead}
                <span className="vw-serif text-brand-300">{titleAccent}</span>
              </h2>
              <p className="mt-3 text-[13.5px] leading-[1.6] text-on-navy md:mt-4 md:max-w-[520px] md:text-[15px] md:leading-[1.65]">
                {intro}
              </p>
            </div>
          </div>

          <ul className="mt-3 rounded-card border border-line bg-surface px-5 py-1 md:mt-0 md:grid md:flex-1 md:grid-cols-[repeat(auto-fit,minmax(180px,1fr))] md:gap-4 md:rounded-none md:border-0 md:bg-transparent md:p-0">
            {items.map(({ title, text }) => (
              <li
                key={title}
                className="flex gap-3.5 border-b border-line-soft py-[18px] last:border-0 md:block md:rounded-tile md:border md:border-line md:bg-surface md:p-5 md:last:border"
              >
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-600 md:hidden"
                >
                  <Check size={18} strokeWidth={2.2} />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-semibold leading-[1.3] text-ink md:text-base">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-[1.55] text-ink-body md:mt-2 md:text-sm md:leading-[1.6]">
                    {text}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}
