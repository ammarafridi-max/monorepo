import Image from "next/image";
import Link from "next/link";
import { cheapestPackage } from "@/components/home/Destinations";

export default function DestinationGrid({ visas = [], basePath }) {
  return (
    <ul className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-3">
      {visas.map((visa) => {
        const cheapest = cheapestPackage(visa);
        const from = cheapest ? Number(cheapest.price) || null : null;
        const currency = cheapest?.currency || "AED";

        return (
          <li key={visa.slug} className="flex">
            <Link
              href={`${basePath}/visa/${visa.slug}`}
              className="group relative flex h-[190px] w-full flex-col justify-end overflow-hidden rounded-tile bg-navy p-3.5 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 md:h-[250px] md:rounded-card md:p-5"
            >
              {visa.heroImageUrl && (
                <Image
                  src={visa.heroImageUrl}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 27vw, (min-width: 768px) 42vw, 45vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              )}
              <span
                aria-hidden="true"
                className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,21,48,0)_25%,rgba(11,21,48,0.92)_100%)]"
              />
              {cheapest?.timeline && (
                <span className="absolute left-5 top-5 hidden rounded-full bg-surface px-3 py-1.5 text-[12.5px] font-semibold text-ink md:block">
                  {cheapest.timeline}
                </span>
              )}
              <h3 className="relative text-[17px] font-semibold leading-[1.2] tracking-[-0.025em] md:text-[22px] md:font-medium md:tracking-[-0.03em]">
                {visa.countryName}
                <span className="sr-only"> visa</span>
              </h3>
              {from != null && (
                <p className="relative mt-1 text-[12.5px] font-semibold text-on-navy-strong md:mt-2 md:text-sm">
                  From {currency} {from.toLocaleString()}
                </p>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
