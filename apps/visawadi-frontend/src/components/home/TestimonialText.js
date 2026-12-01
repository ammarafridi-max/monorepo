"use client";

import { useEffect, useRef, useState } from "react";

export default function TestimonialText({ text, className = "" }) {
  const ref = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [clipped, setClipped] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || expanded) return;
    setClipped(el.scrollHeight > el.clientHeight + 1);
  }, [text, expanded]);

  return (
    <>
      <blockquote
        ref={ref}
        className={`${className} ${expanded ? "" : "max-md:line-clamp-[8]"}`}
      >
        {text}
      </blockquote>
      {(clipped || expanded) && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          className="mt-1 inline-flex min-h-11 items-center self-start text-[13.5px] font-semibold text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 md:hidden"
        >
          {expanded ? "Show less" : "Read more"}
        </button>
      )}
    </>
  );
}
