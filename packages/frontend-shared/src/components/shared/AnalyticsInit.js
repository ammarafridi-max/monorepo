'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { initializeGA } from '../../utils/analytics';
import { initializeClarity } from '../../utils/clarity';
import { initializeMetaPixel } from '../../utils/pixel';
import { initializeOpenAIPixel } from '../../utils/openaiPixel';
import { captureAttribution } from '../../utils/attribution';

const CHECKOUT_PATH = /(payment|success|confirmation)/i;

function initializeTrackers() {
  initializeGA();
  initializeClarity();
  initializeMetaPixel();
  initializeOpenAIPixel();
}

export default function AnalyticsInit({ enabled = true }) {
  const pathname = usePathname();
  const isActive = enabled && !pathname?.startsWith('/admin');
  const isCheckoutRoute = CHECKOUT_PATH.test(pathname ?? '');

  useEffect(() => {
    if (!isActive) return undefined;

    captureAttribution();

    if (isCheckoutRoute) {
      initializeTrackers();
      return undefined;
    }

    if ('requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(initializeTrackers);
      return () => window.cancelIdleCallback(idleId);
    }

    const timeoutId = window.setTimeout(initializeTrackers, 1200);
    return () => window.clearTimeout(timeoutId);
  }, [isActive, isCheckoutRoute]);

  return null;
}
