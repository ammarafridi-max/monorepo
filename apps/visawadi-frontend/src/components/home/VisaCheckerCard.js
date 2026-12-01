import VisaCheckerPanel from "@/components/home/VisaCheckerPanel";

const NOTE = "Free to check. No account needed.";

export default function VisaCheckerCard({ heading, className = "" }) {
  return (
    <div className={`rounded-card border border-line bg-surface p-5 md:p-6 ${className}`}>
      {heading && (
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1.5 md:mb-5 md:px-1">
          <h2 className="text-lg font-semibold tracking-[-0.02em] text-ink md:tracking-[-0.015em]">
            {heading}
          </h2>
          <p className="hidden text-sm text-ink-body md:block">{NOTE}</p>
        </div>
      )}

      <VisaCheckerPanel />

      <p
        className={`mt-3 text-center text-[11.5px] text-ink-body ${heading ? "md:hidden" : "md:text-[13px]"}`}
      >
        {NOTE}
      </p>
    </div>
  );
}
