"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, FileText, Home, Search } from "lucide-react";
import { DEFAULT_COUNTRY } from "@/config/countries";

const TABS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/visa-check", label: "Check", icon: Search },
  { href: `/${DEFAULT_COUNTRY.slug}`, label: "Apply", icon: FileText },
  { href: "/blog", label: "Guides", icon: BookOpen },
];

const VISA_DETAIL_PATH = /^\/[^/]+\/visa\/[^/]+/;

function isCurrent(href, pathname) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname?.startsWith(`${href}/`);
}

export default function HomeTabBar() {
  const pathname = usePathname();
  if (VISA_DETAIL_PATH.test(pathname ?? "")) return null;

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <ul className="grid grid-cols-4 px-1">
        {TABS.map(({ href, label, icon: Icon }) => {
          const current = isCurrent(href, pathname);
          return (
            <li key={label}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600 ${
                  current ? "text-brand-600" : "text-ink-body hover:text-ink"
                }`}
              >
                <Icon
                  size={23}
                  strokeWidth={current ? 2.2 : 1.8}
                  aria-hidden="true"
                />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
