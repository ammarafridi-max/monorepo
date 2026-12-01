import { buttonClass } from "@/components/design-system/Button";
import Link from "next/link";

function PageLink({ href, disabled, children }) {
  const classes = buttonClass({ variant: "outline", size: "sm" });
  if (disabled) {
    return (
      <span aria-disabled="true" className={`${classes} cursor-not-allowed opacity-50`}>
        {children}
      </span>
    );
  }
  return (
    <Link href={href} className={classes}>
      {children}
    </Link>
  );
}

export default function Pagination({ pagination, currentPage, basePath }) {
  if (!pagination || pagination.totalPages <= 1) return null;

  const prevHref = currentPage - 1 <= 1 ? basePath : `${basePath}?page=${currentPage - 1}`;
  const nextHref = `${basePath}?page=${currentPage + 1}`;

  return (
    <nav
      aria-label="Pagination"
      className="mt-6 flex items-center justify-between gap-4 border-t border-line pt-5 md:mt-9 md:pt-6"
    >
      <PageLink href={prevHref} disabled={!pagination.hasPrevPage}>
        Previous
      </PageLink>
      <span className="text-[13.5px] text-ink-body">
        Page {currentPage} of {pagination.totalPages}
      </span>
      <PageLink href={nextHref} disabled={!pagination.hasNextPage}>
        Next
      </PageLink>
    </nav>
  );
}
