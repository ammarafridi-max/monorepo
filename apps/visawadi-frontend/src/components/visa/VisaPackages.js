import { Check, Minus } from "lucide-react";
import { Section, HEADING } from "@/components/design-system/Shell";
import { buttonClass } from "@/components/design-system/Button";

const LIST_LABEL = "text-[12.5px] font-semibold";
const LIST = "mt-2.5 flex flex-col gap-2.5 text-[13.5px] leading-[1.45] md:text-[14.5px]";

function PackageCard({ pkg, onSelect }) {
  const highlighted = Boolean(pkg.isHighlighted);
  const features = pkg.features ?? [];
  const exclusions = pkg.exclusions ?? [];

  return (
    <li className="flex w-[84%] shrink-0 snap-start md:w-auto md:shrink">
      <article
        className={`flex w-full flex-col rounded-card bg-surface p-5 text-ink md:p-7 ${
          highlighted ? "ring-2 ring-inset ring-brand-600" : "border border-line"
        }`}
      >
        <div className="flex min-h-6 items-center justify-between gap-3">
          <h3 className="text-lg font-semibold tracking-[-0.02em] md:text-xl">
            {pkg.name}
          </h3>
          {highlighted && (
            <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-[11.5px] font-semibold text-brand-600">
              Most popular
            </span>
          )}
        </div>
        <div className="mt-3.5 flex items-baseline justify-between gap-3">
          <p className="text-[30px] font-medium leading-none tracking-[-0.04em] md:text-[34px]">
            <span className="text-[13px] font-semibold tracking-normal text-ink-body">
              {pkg.currency || "AED"}{" "}
            </span>
            {Number(pkg.price).toLocaleString()}
          </p>
          {pkg.timeline && (
            <span className="text-[13px] text-ink-body">{pkg.timeline}</span>
          )}
        </div>

        {features.length > 0 && (
          <div className="mt-5">
            <p className={`${LIST_LABEL} text-brand-600`}>Includes</p>
            <ul className={LIST}>
              {features.map((feature) => (
                <li key={feature} className="flex gap-2.5">
                  <Check
                    size={16}
                    strokeWidth={2.4}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-brand-600"
                  />
                  {feature}
                </li>
              ))}
            </ul>
          </div>
        )}

        {exclusions.length > 0 && (
          <div className="mt-5">
            <p className={`${LIST_LABEL} text-ink-body`}>Does not include</p>
            <ul className={`${LIST} text-ink-body`}>
              {exclusions.map((exclusion) => (
                <li key={exclusion} className="flex gap-2.5">
                  <Minus size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                  {exclusion}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-auto pt-6">
          <button
            type="button"
            onClick={() => onSelect?.(pkg.name)}
            className={buttonClass({
              variant: highlighted ? "primary" : "outline",
              size: "block",
            })}
          >
            Choose {pkg.name}
          </button>
        </div>
      </article>
    </li>
  );
}

export default function VisaPackages({ packages = [], countryName, onPackageSelect }) {
  if (!packages.length) return null;
  const subject = countryName ? `${countryName} visa` : "visa";

  return (
    <Section id="packages" className="scroll-mt-4">
      <div className="md:flex md:flex-wrap md:items-end md:justify-between md:gap-x-10 md:gap-y-4">
        <h2 className={`${HEADING} md:flex-[1_1_360px]`}>
          {countryName ? `${countryName} visa` : "Visa"} packages
        </h2>
      </div>

      <ul className="vw-swipe mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 max-md:-mx-[5vw] max-md:scroll-pl-[5vw] max-md:px-[5vw] md:mt-9 md:grid md:grid-cols-[repeat(auto-fit,minmax(280px,1fr))] md:gap-4 md:overflow-visible md:p-0">
        {packages.map((pkg) => (
          <PackageCard key={pkg.name} pkg={pkg} onSelect={onPackageSelect} />
        ))}
      </ul>

    </Section>
  );
}
