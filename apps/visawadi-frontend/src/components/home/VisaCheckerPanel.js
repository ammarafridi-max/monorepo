"use client";

import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, Search } from "lucide-react";
import { COUNTRIES } from "@travel-suite/frontend-shared/data/countries";
import { useVisaCheck } from "@travel-suite/frontend-shared/hooks/visa/useVisaCheck";
import { useVisaDestinations } from "@travel-suite/frontend-shared/hooks/visa/useVisaDestinations";
import { buttonClass } from "@/components/design-system/Button";
import FieldSelect from "@/components/design-system/FieldSelect";

export default function VisaCheckerPanel({ resultPath = "/visa-check" }) {
  const router = useRouter();
  const v = useVisaCheck();
  const {
    destinations,
    loading: destinationsLoading,
    error: destinationsError,
  } = useVisaDestinations();

  const busy = v.loading || destinationsLoading;
  const error = v.error || destinationsError;

  async function onSubmit(e) {
    const answer = await v.submit(e);
    if (!resultPath || !answer?.destination) return;
    const params = new URLSearchParams({ nationality: v.nationality });
    if (v.residence) params.set("residence", v.residence);
    router.push(
      `${resultPath}/${String(answer.destination).toLowerCase()}?${params.toString()}`,
    );
  }

  return (
    <form onSubmit={onSubmit} aria-label="Check whether you need a visa">
      <div className="md:grid md:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,0.9fr)] md:items-end md:gap-3">
        <div className="rounded-[18px] border border-line-group md:contents">
          <div className="border-b border-line-soft md:border-0">
            <FieldSelect
              label="Nationality"
              value={v.nationality}
              onChange={v.setNationality}
              options={COUNTRIES}
              placeholder="Your passport"
              triggerClassName="max-md:rounded-t-[17px]"
            />
          </div>
          <div className="border-b border-line-soft md:border-0">
            <FieldSelect
              label="You live in"
              hint="optional"
              value={v.residence}
              onChange={v.setResidence}
              options={COUNTRIES}
              placeholder="Country of residence"
            />
          </div>
          <div>
            <FieldSelect
              label="Going to"
              value={v.destination}
              onChange={v.setDestination}
              options={destinations}
              placeholder={destinationsLoading ? "Loading" : "Destination"}
              disabled={destinationsLoading}
              triggerClassName="max-md:rounded-b-[17px]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className={buttonClass({
            variant: "brand",
            size: "field",
            className: "mt-3 md:mt-0",
          })}
        >
          {busy ? (
            <Loader2 size={18} aria-hidden="true" className="animate-spin" />
          ) : (
            <Search size={18} aria-hidden="true" />
          )}
          {v.loading ? "Checking" : "Check my visa"}
        </button>
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {v.loading ? "Checking visa requirement" : ""}
      </p>

      {error && (
        <p
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-field border border-notice/30 bg-notice-soft px-4 py-3.5 text-sm font-medium text-ink"
        >
          <AlertCircle
            size={17}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-notice"
          />
          {error}
        </p>
      )}
    </form>
  );
}
