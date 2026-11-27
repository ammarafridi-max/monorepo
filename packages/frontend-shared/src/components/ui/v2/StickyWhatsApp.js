'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { FaWhatsapp } from 'react-icons/fa';
import { reportWhatsappClick } from '../../../utils/whatsappConversion.js';

export default function StickyWhatsApp({
  phoneNumber,
  label = 'Chat with us on WhatsApp',
  hidePathPrefixes = [],
  bottomOffset,
  revealOnScroll = true,
}) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!revealOnScroll) return undefined;
    const onScroll = () => setScrolled(window.scrollY > 80);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [revealOnScroll]);

  if (hidePathPrefixes.some((prefix) => pathname?.startsWith(prefix))) {
    return null;
  }

  if (!phoneNumber || phoneNumber === 'PLACEHOLDER_WHATSAPP_NUMBER') {
    if (typeof window !== 'undefined') {
      console.warn('[StickyWhatsApp] missing phoneNumber — not rendering');
    }
    return null;
  }

  const digits = String(phoneNumber).replace(/\D/g, '');
  const href = `https://wa.me/${digits}`;
  const visible = !revealOnScroll || scrolled;

  return (
    <a
      href={href}
      onClick={reportWhatsappClick}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      style={bottomOffset ? { bottom: bottomOffset } : undefined}
      className={`fixed right-4 z-40 flex h-14 w-14 ${bottomOffset ? '' : 'bottom-4'} items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg hover:scale-105 active:scale-95 transition-all duration-300 ${
        visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0 md:pointer-events-auto md:translate-y-0 md:opacity-100'
      }`}
    >
      <FaWhatsapp size={28} aria-hidden="true" />
    </a>
  );
}
