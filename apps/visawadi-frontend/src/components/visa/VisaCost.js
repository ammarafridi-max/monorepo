import { Section, HEADING, SUBHEADING } from "@/components/design-system/Shell";
import GuideLink from "@/components/visa/GuideLink";

export default function VisaCost({ rows = [], countryName, guide, currency = "AED" }) {
  if (!rows.length) return null;
  const subject = countryName ? `${countryName} visa` : "visa";
  const total = rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);

  return (
    <Section id="cost" className="scroll-mt-4">
      <div className="md:flex md:flex-wrap md:items-end md:justify-between md:gap-x-10 md:gap-y-4">
        <h2 className={`${HEADING} md:flex-[1_1_360px]`}>
          {countryName ? `${countryName} visa cost` : "Cost"} breakdown
        </h2>
        <p className={`mt-2 md:mt-0 md:max-w-[440px] md:flex-[1_1_340px] ${SUBHEADING}`}>
          A full breakdown of every fee, including government and third-party charges
          passed through at cost.
        </p>
      </div>

      <ul className="mt-4 grid grid-cols-1 gap-3 md:mt-9 md:grid-cols-[repeat(auto-fit,minmax(190px,1fr))] md:gap-4">
        {rows.map((row) => (
          <li
            key={row.item}
            className="flex flex-col rounded-tile border border-line bg-surface p-5"
          >
            <p className="text-sm font-semibold leading-[1.35] text-ink">{row.item}</p>
            <p className="mt-3 text-2xl font-medium tracking-[-0.03em] text-ink md:text-[26px]">
              <span className="text-[13px] font-semibold tracking-normal text-ink-body">
                {row.currency || currency}{" "}
              </span>
              {Number(row.amount).toLocaleString()}
            </p>
            {row.note && (
              <p className="mt-2.5 text-[12.5px] leading-[1.55] text-ink-body md:text-[13px]">
                {row.note}
              </p>
            )}
          </li>
        ))}
        <li className="flex flex-col rounded-tile bg-navy p-5 text-white">
          <p className="text-sm font-semibold">Indicative total</p>
          <p className="mt-3 text-[28px] font-medium tracking-[-0.03em] md:text-[30px]">
            <span className="text-[13px] font-semibold tracking-normal text-on-navy">
              {currency}{" "}
            </span>
            {total.toLocaleString()}
          </p>
          <p className="mt-2.5 text-[12.5px] leading-[1.55] text-on-navy md:text-[13px]">
            Prices are indicative. Government and third-party fees are passed through
            at cost and may change without notice.
          </p>
        </li>
      </ul>

      <GuideLink
        guide={guide}
        label={`Read our guide on the full cost breakdown of a ${subject}`}
      />
    </Section>
  );
}
