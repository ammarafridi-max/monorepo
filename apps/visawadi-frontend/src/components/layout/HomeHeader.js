"use client";

import Image from "next/image";
import Link from "next/link";
import { UserRound } from "lucide-react";
import Button from "@/components/design-system/Button";
import Container from "@travel-suite/frontend-shared/components/shared/layout/Container";
import DestinationsMenu from "@/components/layout/DestinationsMenu";
import WhatsAppIcon from "@/components/layout/WhatsAppIcon";
import WhatsAppLink from "@/components/layout/WhatsAppLink";
import useHideOnScroll from "@/components/layout/useHideOnScroll";
import { NAV_LINKS, PRIMARY_ACTION, SECONDARY_ACTION } from "@/config/homeNav";
import { WHATSAPP_URL } from "@/config/contact";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2";

const NAV_LINK = `inline-flex min-h-11 items-center text-sm font-medium text-ink-soft transition-colors hover:text-ink ${FOCUS}`;

const ICON_BUTTON = `inline-flex h-11 w-11 items-center justify-center rounded-full ${FOCUS}`;

function NavLink({ href, label, rel }) {
  if (href.startsWith("#")) {
    return (
      <a href={href} className={NAV_LINK}>
        {label}
      </a>
    );
  }
  return (
    <Link href={href} rel={rel} className={NAV_LINK}>
      {label}
    </Link>
  );
}

export default function HomeHeader() {
  const hidden = useHideOnScroll();
  const trackRel = SECONDARY_ACTION.nofollow ? "nofollow" : undefined;

  return (
    <header
      className={`sticky top-0 z-50 border-b border-line-soft bg-surface transition-transform duration-[250ms] md:relative md:translate-y-0 md:border-0 md:bg-transparent ${
        hidden ? "-translate-y-full" : "translate-y-0"
      }`}
    >
      <Container className="flex h-14 items-center justify-between gap-3 md:h-auto md:min-h-[72px] md:py-2">
        <Link
          href="/"
          aria-label="VisaWadi home"
          className={`inline-flex min-h-11 shrink-0 items-center rounded-lg ${FOCUS}`}
        >
          <Image
            src="/brand-logo-dark.png"
            alt="VisaWadi"
            width={985}
            height={220}
            priority
            sizes="160px"
            className="h-7 w-auto md:h-8"
          />
        </Link>

        <nav aria-label="Primary" className="hidden md:block">
          <ul className="flex flex-wrap items-center justify-end gap-x-7 gap-y-1">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                {link.menu ? (
                  <DestinationsMenu label={link.label} triggerClassName={NAV_LINK} />
                ) : (
                  <NavLink {...link} />
                )}
              </li>
            ))}
            <li>
              <NavLink
                href={SECONDARY_ACTION.href}
                label={SECONDARY_ACTION.label}
                rel={trackRel}
              />
            </li>
            <li>
              <Button href={PRIMARY_ACTION.href} variant="brand" size="sm">
                {PRIMARY_ACTION.label}
              </Button>
            </li>
          </ul>
        </nav>

        <div className="flex items-center md:hidden">
          {WHATSAPP_URL && (
            <WhatsAppLink
              href={WHATSAPP_URL}
              aria-label="Chat on WhatsApp"
              className={`${ICON_BUTTON} text-whatsapp`}
            >
              <WhatsAppIcon />
            </WhatsAppLink>
          )}
          <Link
            href={SECONDARY_ACTION.href}
            rel={trackRel}
            aria-label={SECONDARY_ACTION.label}
            className={`${ICON_BUTTON} text-ink`}
          >
            <UserRound size={22} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </div>
      </Container>
    </header>
  );
}
