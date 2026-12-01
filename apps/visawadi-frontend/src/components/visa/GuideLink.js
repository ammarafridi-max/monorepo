import Link from "next/link";

export default function GuideLink({ guide, label, tone = "light", className = "" }) {
  if (!guide?.slug || guide.status !== "published") return null;

  const colour =
    tone === "navy"
      ? "text-brand-300 hover:text-white"
      : "text-brand-600 hover:text-brand-800";

  return (
    <p className={`mt-5 md:mt-6 ${className}`}>
      <Link
        href={`/blog/${guide.slug}`}
        title={guide.title || label}
        className={`inline-flex min-h-11 items-center text-[13.5px] font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 md:text-[14.5px] ${colour}`}
      >
        {label}
      </Link>
    </p>
  );
}
