const SMALL_SCREEN = '(max-width: 1023px)';
const TOP_GAP_PX = 16;
const KEYBOARD_SETTLE_MS = 200;

export function scrollFieldIntoView(element) {
  if (!element || typeof window === 'undefined') return;
  if (!window.matchMedia(SMALL_SCREEN).matches) return;
  window.setTimeout(() => {
    const top = element.getBoundingClientRect().top + window.scrollY - TOP_GAP_PX;
    window.scrollTo({ top: Math.max(top, 0), behavior: 'smooth' });
  }, KEYBOARD_SETTLE_MS);
}
