import Link from "next/link";

export default function Breadcrumbs({ paths = [], className = "" }) {
  if (!paths.length) return null;
  const last = paths.length - 1;

  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-x-2 text-[12.5px] text-ink-body md:text-sm">
        {paths.map(({ label, path }, index) => (
          <li key={path} className="flex items-center gap-x-2">
            {index === last ? (
              <span aria-current="page">{label}</span>
            ) : (
              <>
                <Link
                  href={path}
                  className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink md:min-h-0"
                >
                  {label}
                </Link>
                <span aria-hidden="true">/</span>
              </>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
