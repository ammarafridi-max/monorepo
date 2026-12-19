'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';

const CLASSES =
  'fixed z-30 m-0 right-4 bottom-[calc(3.5rem+1rem+env(safe-area-inset-bottom))] lg:right-6 lg:bottom-6 inline-flex items-center gap-1.5 pl-4 pr-5 py-3 rounded-full bg-primary-700 hover:bg-primary-800 text-white text-sm font-medium shadow-lg shadow-primary-900/20 transition-colors active:scale-95';

export default function AdminFab({ href, onClick, label = 'Create', icon: Icon = Plus }) {
  const content = (
    <>
      <Icon size={16} />
      {label}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={CLASSES}>
        {content}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} className={CLASSES}>
      {content}
    </button>
  );
}
