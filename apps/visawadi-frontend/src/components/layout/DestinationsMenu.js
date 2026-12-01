"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { getPublicVisasForResidenceApi } from "@travel-suite/frontend-shared/services/apiVisa";
import { cloudinaryUrl } from "@travel-suite/frontend-shared/utils/cloudinary";
import { DEFAULT_COUNTRY } from "@/config/countries";
import { DESTINATIONS_MENU } from "@/config/homeNav";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2";

function fromPrice(visa) {
  const prices = (visa?.packages ?? [])
    .map((p) => ({ price: Number(p.price) || 0, currency: p.currency || "AED" }))
    .filter((p) => p.price > 0)
    .sort((a, b) => a.price - b.price);
  return prices[0] ?? null;
}

function useVisasBySlug() {
  const { data } = useQuery({
    queryKey: ["nav-visas", DEFAULT_COUNTRY.code],
    queryFn: () => getPublicVisasForResidenceApi(DEFAULT_COUNTRY.code),
    staleTime: 10 * 60 * 1000,
  });
  const list = Array.isArray(data) ? data : data?.data || [];
  return new Map(list.map((visa) => [visa.slug, visa]));
}

export default function DestinationsMenu({ label, triggerClassName = "" }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [openedOn, setOpenedOn] = useState(pathname);
  const root = useRef(null);
  const closeTimer = useRef(null);
  const panelId = useId();
  const visas = useVisasBySlug();
  const visible = open && openedOn === pathname;

  function show() {
    clearTimeout(closeTimer.current);
    setOpenedOn(pathname);
    setOpen(true);
  }

  function hideSoon() {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 140);
  }

  useEffect(() => {
    if (!visible) return undefined;

    function onPointerDown(event) {
      if (!root.current?.contains(event.target)) setOpen(false);
    }
    function onKeyDown(event) {
      if (event.key === "Escape") {
        setOpen(false);
        root.current?.querySelector("button")?.focus();
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [visible]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  const base = DESTINATIONS_MENU.allHref;

  return (
    <div
      ref={root}
      className="relative"
      onMouseEnter={show}
      onMouseLeave={hideSoon}
      onBlur={(event) => {
        if (!root.current?.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        aria-expanded={visible}
        aria-controls={panelId}
        onClick={() => (visible ? setOpen(false) : show())}
        className={`gap-1.5 ${triggerClassName} ${visible ? "text-ink" : ""}`}
      >
        {label}
        <ChevronDown
          size={15}
          aria-hidden="true"
          className={`text-brand-600 transition-transform duration-200 ${visible ? "rotate-180" : ""}`}
        />
      </button>

      <div
        id={panelId}
        hidden={!visible}
        className="absolute left-1/2 top-full z-50 w-[380px] -translate-x-1/2 pt-2"
      >
        <div className="rounded-card border border-line bg-surface p-2.5 shadow-panel">
          <ul>
            {DESTINATIONS_MENU.primary.map((item) => {
              const visa = visas.get(item.slug);
              const from = fromPrice(visa);
              return (
                <li key={item.slug}>
                  <Link
                    href={`${base}/visa/${item.slug}`}
                    className={`flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-brand-50 ${FOCUS}`}
                  >
                    <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brand-100 text-[11.5px] font-semibold text-brand-600">
                      {visa?.heroImageUrl ? (
                        <Image
                          src={cloudinaryUrl(visa.heroImageUrl, { width: 120 })}
                          alt=""
                          fill
                          sizes="44px"
                          className="object-cover"
                        />
                      ) : (
                        item.code
                      )}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-[14.5px] font-semibold text-ink">{item.label}</span>
                      <span className="truncate text-[12.5px] text-ink-body">{item.desc}</span>
                    </span>
                    {from && (
                      <span className="shrink-0 whitespace-nowrap text-[12.5px] font-semibold text-ink-body">
                        From {from.currency} {from.price.toLocaleString()}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="mx-2 mt-2 border-t border-line-soft pb-1 pt-3">
            <p className="text-[12.5px] font-semibold text-ink-body">Schengen by country</p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {DESTINATIONS_MENU.schengen.map((item) => (
                <li key={item.slug}>
                  <Link
                    href={`${base}/visa/${item.slug}`}
                    className={`inline-flex h-[30px] items-center rounded-full border border-line-soft bg-brand-50 px-[11px] text-[13px] font-medium text-ink transition-colors hover:border-line-field ${FOCUS}`}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <Link
            href={base}
            className={`mt-3 flex h-[46px] items-center justify-center rounded-2xl bg-brand-50 text-sm font-semibold text-brand-600 transition-colors hover:bg-brand-100 ${FOCUS}`}
          >
            All destinations
            <span aria-hidden="true" className="ml-1.5">
              →
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}
