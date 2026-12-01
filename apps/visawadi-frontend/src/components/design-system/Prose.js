export const PROSE_TEXT =
  "text-[14.5px] leading-[1.7] text-ink-body md:text-[15.5px] md:leading-[1.75]";

export const PROSE_LINK =
  "font-semibold text-brand-600 underline underline-offset-4 hover:text-brand-800";

export function ProseHeading({ children }) {
  return (
    <h2 className="mt-9 text-xl font-semibold tracking-[-0.025em] text-ink first:mt-0 md:mt-12 md:text-2xl">
      {children}
    </h2>
  );
}

export function ProseList({ children }) {
  return (
    <ol className={`mt-3 flex list-decimal flex-col gap-2.5 pl-5 md:mt-4 ${PROSE_TEXT}`}>
      {children}
    </ol>
  );
}

export function ProseCard({ children, className = "" }) {
  return (
    <div
      className={`rounded-card border border-line bg-surface px-5 py-6 md:px-10 md:py-10 ${className}`}
    >
      {children}
    </div>
  );
}
