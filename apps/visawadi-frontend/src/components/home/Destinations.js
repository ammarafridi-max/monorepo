import Image from "next/image";
import Link from "next/link";
import Container from "@travel-suite/frontend-shared/components/shared/layout/Container";
import { Section, HEADING } from "@/components/design-system/Shell";

const LINK =
  "inline-flex min-h-11 items-center font-semibold text-brand-600 underline-offset-[5px] hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2";

export function cheapestPackage(visa) {
  return (visa.packages ?? []).reduce(
    (min, p) =>
      min == null || (Number(p.price) || 0) < (Number(min.price) || 0) ? p : min,
    null,
  );
}

function tileLayout(index) {
  if (index === 0) {
    return {
      item: "w-[272px] md:w-auto md:flex-[2_1_460px]",
      link: "md:min-h-[320px] md:p-6",
    };
  }
  if (index < 3) {
    return {
      item: "w-[232px] md:w-auto md:flex-[1_1_220px]",
      link: "md:min-h-[320px] md:p-5",
    };
  }
  return {
    item: "w-[232px] md:w-auto md:flex-[1_1_240px]",
    link: "md:min-h-[260px] md:p-5",
  };
}

function DestinationTile({ visa, basePath, index }) {
  const featured = index === 0;
  const layout = tileLayout(index);
  const cheapest = cheapestPackage(visa);
  const from = cheapest ? Number(cheapest.price) || null : null;
  const currency = cheapest?.currency || "AED";
  const timeline = cheapest?.timeline;
  const blurb = featured ? visa.excerpt || visa.heroSubheadline || "" : "";

  return (
    <li
      className={`flex shrink-0 snap-start md:shrink md:snap-align-none ${layout.item}`}
    >
      <Link
        href={`${basePath}/visa/${visa.slug}`}
        className={`group relative flex h-[340px] w-full flex-col justify-end overflow-hidden rounded-tile bg-navy p-[18px] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 md:h-auto md:rounded-card ${layout.link}`}
      >
        {visa.heroImageUrl && (
          <Image
            src={visa.heroImageUrl}
            alt=""
            fill
            sizes={
              featured
                ? "(min-width: 768px) 50vw, 272px"
                : "(min-width: 768px) 33vw, 232px"
            }
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        )}
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,21,48,0)_30%,rgba(11,21,48,0.92)_100%)]"
        />
        {timeline && (
          <span className="absolute left-3.5 top-3.5 rounded-full bg-surface px-2.5 py-[5px] text-[11px] font-semibold text-ink md:left-5 md:top-5 md:px-3 md:py-1.5 md:text-[12.5px]">
            {timeline}
          </span>
        )}
        <h3
          className={`relative font-semibold tracking-[-0.03em] md:font-medium ${
            featured
              ? "text-[22px] md:text-[28px] md:tracking-[-0.035em]"
              : "text-xl md:text-[22px]"
          }`}
        >
          {visa.countryName}
          {featured && <span className="max-md:sr-only"> visa</span>}
          {!featured && <span className="sr-only"> visa</span>}
        </h3>
        {blurb && (
          <p className="relative mt-1 line-clamp-2 text-[12.5px] leading-[1.45] text-on-navy-strong md:mt-2 md:line-clamp-none md:max-w-[440px] md:text-[14.5px] md:leading-[1.6]">
            {blurb}
          </p>
        )}
        {from != null && (
          <p className="relative mt-2 text-[13.5px] font-semibold md:mt-2 md:text-sm">
            From {currency} {from.toLocaleString()}
            <span aria-hidden="true" className="hidden md:inline">
              {" "}
              →
            </span>
          </p>
        )}
      </Link>
    </li>
  );
}

export default function Destinations({ visas = [], basePath, allHref, heading }) {
  if (!visas.length) return null;

  return (
    <Section id="destinations" bare>
      <Container>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className={HEADING}>{heading}</h2>
          <Link href={allHref} className={`${LINK} text-[13.5px] md:hidden`}>
            See all
          </Link>
        </div>

        <ul className="vw-swipe mt-2 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 pt-1 max-md:-mx-[5vw] max-md:scroll-pl-[5vw] max-md:px-[5vw] md:mt-9 md:flex-wrap md:gap-4 md:overflow-visible md:p-0">
          {visas.map((visa, index) => (
            <DestinationTile
              key={visa.slug}
              visa={visa}
              basePath={basePath}
              index={index}
            />
          ))}
        </ul>

        <p className="mt-6 hidden md:block">
          <Link href={allHref} className={`${LINK} text-[15px] underline`}>
            All destinations
          </Link>
        </p>
      </Container>
    </Section>
  );
}
