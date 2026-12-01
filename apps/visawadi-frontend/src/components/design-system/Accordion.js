"use client";

import { useId, useState } from "react";
import { Minus, Plus } from "lucide-react";

export default function Accordion({ question, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const panelId = `${id}-panel`;
  const buttonId = `${id}-button`;
  const Icon = open ? Minus : Plus;

  return (
    <div className="border-b border-line-soft last:border-0">
      <h3>
        <button
          type="button"
          id={buttonId}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
          className="flex min-h-[60px] w-full items-center justify-between gap-4 rounded-lg py-2 text-left text-[14.5px] font-semibold leading-[1.35] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 md:gap-5 md:text-base"
        >
          {question}
          <Icon size={20} aria-hidden="true" className="shrink-0 text-brand-600" />
        </button>
      </h3>

      <div
        className={`grid transition-[grid-template-rows] duration-300 ease-out ${
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div
          id={panelId}
          role="region"
          aria-labelledby={buttonId}
          className={`overflow-hidden ${open ? "visible" : "invisible"}`}
        >
          <p className="pb-[18px] text-[13.5px] leading-[1.6] text-ink-body md:max-w-[680px] md:pb-5 md:text-[14.5px] md:leading-[1.7]">
            {children}
          </p>
        </div>
      </div>
    </div>
  );
}
