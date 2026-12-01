import { Check, Minus } from "lucide-react";
import { Section, HEADING, SUBHEADING } from "@/components/design-system/Shell";
import { buttonClass } from "@/components/design-system/Button";
import GuideLink from "@/components/visa/GuideLink";

function PackageCard({ pkg, onSelect }) {
  const highlighted = Boolean(pkg.isHighlighted);
  const muted = highlighted ? "text-on-navy" : "text-ink-body";

  return (
    <li className="flex">
      <article
        className={`flex w-full flex-col rounded-card border p-5 md:p-6 ${
          highlighted
            ? "border-navy bg-navy text-white shadow-panel"
            : "border-line bg-surface text-ink"
        }`}
      >
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-lg font-semibold tracking-[-0.02em] md:text-xl">
            {pkg.name}
          </h3>
          {pkg.timeline && <span className={`text-[13px] ${muted}`}>{pkg.timeline}</span>}
        </div>
        <p className="mt-3 text-[28px] font-medium tracking-[-0.04em] md:text-[32px]">
          <span className={`text-sm font-semibold tracking-normal ${muted}`}>
            {pkg.currency || "AED"}{" "}
          </span>
          {Number(pkg.price).toLocaleString()}
        </p>
        {pkg.description && (
          <p className={`mt-2 text-[13.5px] leading-[1.55] md:min-h-[66px] md:text-[14.5px] ${muted}`}>
            {pkg.description}
          </p>
        )}
        <button
          type="button"
          onClick={() => onSelect?.(pkg.name)}
          className={buttonClass({
            variant: highlighted ? "light" : "outline",
            size: "block",
            className: "mt-4",
          })}
        >
          Choose {pkg.name}
        </button>
        <ul
          className={`mt-5 flex flex-col gap-2.5 border-t pt-5 text-[13.5px] leading-[1.45] md:text-[14.5px] ${
            highlighted ? "border-white/20" : "border-line-soft"
          }`}
        >
          {(pkg.features ?? []).map((feature) => (
            <li key={feature} className="flex gap-2.5">
              <Check
                size={16}
                strokeWidth={2.4}
                aria-hidden="true"
                className={`mt-0.5 shrink-0 ${highlighted ? "text-brand-300" : "text-brand-600"}`}
              />
              {feature}
            </li>
          ))}
          {(pkg.exclusions ?? []).map((exclusion) => (
            <li key={exclusion} className={`flex gap-2.5 ${muted}`}>
              <Minus size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
              <span>
                <span className="sr-only">Not included: </span>
                {exclusion}
              </span>
            </li>
          ))}
        </ul>
      </article>
    </li>
  );
}

export default function VisaPackages({ packages = [], countryName, guide, onPackageSelect }) {
  if (!packages.length) return null;
  const subject = countryName ? `${countryName} visa` : "visa";

  return (
    <Section id="packages" className="scroll-mt-4">
      <div className="md:flex md:flex-wrap md:items-end md:justify-between md:gap-x-10 md:gap-y-4">
        <h2 className={`${HEADING} md:flex-[1_1_360px]`}>
          {countryName ? `${countryName} visa` : "Visa"} packages
        </h2>
        <p className={`mt-2 md:mt-0 md:max-w-[440px] md:flex-[1_1_340px] ${SUBHEADING}`}>
          Clear, upfront package pricing with no hidden fees. Choose the option that
          fits your timeline and budget.
        </p>
      </div>

      <ul className="mt-4 flex flex-col gap-3 md:mt-9 md:grid md:grid-cols-[repeat(auto-fit,minmax(260px,1fr))] md:gap-4">
        {packages.map((pkg) => (
          <PackageCard key={pkg.name} pkg={pkg} onSelect={onPackageSelect} />
        ))}
      </ul>

      <GuideLink
        guide={guide}
        label={`Read our guide on choosing the right ${subject} package`}
        className="md:text-center"
      />
    </Section>
  );
}
