import Image from "next/image";
import {
  Award,
  BadgeCheck,
  Check,
  Clock,
  Eye,
  FileCheck,
  Languages,
  Receipt,
  RotateCcw,
  Users,
} from "lucide-react";
import { Section } from "@/components/design-system/Shell";

const PHOTO_ALT =
  "A couple reviewing their application papers with a visa specialist";

const ICONS = { Award, BadgeCheck, Clock, Eye, FileCheck, Languages, Receipt, RotateCcw, Users };

export default function WhyVisaWadi({ titleLead, titleAccent, intro, items = [] }) {
  return (
    <Section>
      <div className="md:flex md:items-stretch md:gap-14">
        <div className="relative h-[220px] overflow-hidden rounded-card bg-brand-100 md:h-auto md:min-h-[420px] md:flex-[1_1_0%]">
          <Image
            src="/happy-traveler1.webp"
            alt={PHOTO_ALT}
            fill
            sizes="(min-width: 768px) 40vw, 90vw"
            className="object-cover object-[center_20%]"
          />
        </div>

        <div className="mt-6 md:mt-0 md:flex md:flex-[1.2_1_0%] md:flex-col md:justify-center">
          <h2 className="text-2xl font-medium leading-[1.12] tracking-[-0.03em] text-ink md:text-[clamp(1.75rem,2.9vw,2.5rem)] md:leading-[1.1] md:tracking-[-0.035em]">
            {titleLead}
            <span className="vw-serif text-brand-600">{titleAccent}</span>
          </h2>
          {intro && (
            <p className="mt-3 text-[13.5px] leading-[1.6] text-ink-body md:mt-4 md:max-w-[520px] md:text-[15px] md:leading-[1.65]">
              {intro}
            </p>
          )}

          <ul className="mt-4 md:mt-5">
            {items.map(({ title, text, icon }) => {
              const Icon = ICONS[icon] ?? Check;
              return (
                <li key={title} className="flex gap-4 py-3.5">
                  <Icon
                    size={22}
                    strokeWidth={1.8}
                    aria-hidden="true"
                    className="mt-px shrink-0 text-brand-600"
                  />
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-semibold leading-[1.3] text-ink md:text-base">
                      {title}
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-[1.55] text-ink-body md:text-sm md:leading-[1.6]">
                      {text}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </Section>
  );
}
