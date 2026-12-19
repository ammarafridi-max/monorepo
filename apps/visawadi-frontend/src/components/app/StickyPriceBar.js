'use client';

import { useEffect, useRef, useState } from 'react';

export default function StickyPriceBar({
  fromPrice,
  currency = 'AED',
  ctaText = 'Get free consultation',
  onCtaClick,
  hidden = false,
}) {
  const sentinel = useRef(null);
  const [pastHero, setPastHero] = useState(false);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setPastHero(!e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const show = pastHero && !hidden;

  return (
    <>
      <div ref={sentinel} aria-hidden="true" />
      <div
        className={`fixed inset-x-0 z-30 border-t border-line bg-surface bottom-0 px-4 pt-2.5 transition-transform duration-200 md:hidden ${
          show ? 'translate-y-0' : 'translate-y-full'
        }`}
        style={{ paddingBottom: 'calc(10px + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="flex items-center gap-3">
          {fromPrice != null && (
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold text-ink-body">From</p>
              <p className="text-lg font-semibold leading-none tracking-[-0.02em] text-ink">
                {currency} {Number(fromPrice).toLocaleString()}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={onCtaClick}
            className="min-h-12 shrink-0 rounded-field bg-brand-600 px-5 text-[15px] font-semibold text-white hover:bg-brand-800"
          >
            {ctaText}
          </button>
        </div>
      </div>
    </>
  );
}
