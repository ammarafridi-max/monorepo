import Link from "next/link";
import { Section, HEADING } from "@/components/design-system/Shell";
import { PROSE_LINK } from "@/components/design-system/Prose";

export default function VisaMoreGuides({ guides = [], countryName }) {
  if (!guides.length) return null;
  const subject = countryName ? `${countryName} visa` : "visa";

  return (
    <Section id="guides" containerClassName="md:max-w-[760px]">
      <div className="md:text-center">
        <h2 className={HEADING}>More {subject} guides</h2>
      </div>

      <ul className="mt-4 flex flex-col gap-3 rounded-card border border-line bg-surface px-5 py-5 md:mt-9 md:px-7 md:py-6">
        {guides.map((g) => (
          <li key={g.slug}>
            <Link href={`/blog/${g.slug}`} className={PROSE_LINK}>
              {g.title}
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
