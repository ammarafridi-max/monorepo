import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import SocialLinks from "@travel-suite/frontend-shared/components/ui/v2/SocialLinks";
import Container from "@travel-suite/frontend-shared/components/shared/layout/Container";
import WhatsAppLink from "@/components/layout/WhatsAppLink";
import { FOOTER_COLUMNS, FOOTER_LEGAL } from "@/config/homeNav";
import { EMAIL, WHATSAPP_URL, ADDRESS, GMB_URL, SOCIALS } from "@/config/contact";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2";

const COLUMN_LINK = `inline-flex min-h-11 items-center text-[13.5px] text-ink-body transition-colors hover:text-ink md:min-h-10 md:text-[15px] ${FOCUS}`;

const CONTACT_ROW = `flex min-h-[52px] items-center justify-between text-sm text-ink transition-colors hover:text-brand-600 md:min-h-11 md:justify-start md:text-[15px] ${FOCUS}`;

const COLUMN_HEADING =
  "text-[11px] font-semibold uppercase tracking-[0.1em] text-ink md:text-xs";

function Chevron() {
  return (
    <ChevronRight size={16} aria-hidden="true" className="text-ink-body md:hidden" />
  );
}

export default function HomeFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="pb-7 pt-10 md:pb-10 md:pt-16">
      <Container>
        <div className="md:flex md:flex-wrap md:gap-x-16 md:gap-y-12">
          <div className="md:max-w-[380px] md:flex-[2_1_300px]">
            <Link
              href="/"
              aria-label="VisaWadi home"
              className={`inline-flex min-h-11 items-center rounded-lg ${FOCUS}`}
            >
              <Image
                src="/brand-logo-dark.png"
                alt="VisaWadi"
                width={985}
                height={220}
                sizes="160px"
                className="h-7 w-auto md:h-8"
              />
            </Link>
            <p className="mt-2 text-[13px] leading-[1.6] text-ink-body md:mt-3 md:text-[15px] md:leading-[1.7]">
              Visa application support for UAE residents. We prepare the file, check
              every document against embassy requirements, and follow it to a decision.
            </p>

            <div className="mt-5 rounded-[20px] border border-line bg-surface px-4 md:rounded-none md:border-0 md:bg-transparent md:px-0">
              <a
                href={`mailto:${EMAIL}`}
                className={`${CONTACT_ROW} ${WHATSAPP_URL ? "border-b border-line-soft md:border-0" : ""}`}
              >
                {EMAIL}
                <Chevron />
              </a>
              {WHATSAPP_URL && (
                <WhatsAppLink href={WHATSAPP_URL} className={CONTACT_ROW}>
                  Message us on WhatsApp
                  <Chevron />
                </WhatsAppLink>
              )}
            </div>

            {ADDRESS && (
              <address className="mt-5 text-[13.5px] not-italic leading-7 text-ink-body md:text-[15px]">
                {GMB_URL ? (
                  <a href={GMB_URL} target="_blank" rel="noopener noreferrer" className="hover:text-ink">
                    {ADDRESS}
                  </a>
                ) : (
                  ADDRESS
                )}
              </address>
            )}

            <SocialLinks socials={SOCIALS} tone="light" className="mt-5" />
          </div>

          <div className="mt-7 grid grid-cols-2 gap-x-4 gap-y-7 md:contents">
            {FOOTER_COLUMNS.map(({ heading, links }) => (
              <div key={heading} className="md:flex-[1_1_160px]">
                <h2 className={COLUMN_HEADING}>{heading}</h2>
                <ul className="mt-2 md:mt-4">
                  {links.map(({ label, href }) => (
                    <li key={label}>
                      <Link href={href} className={COLUMN_LINK}>
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div className="md:hidden">
              <h2 className={COLUMN_HEADING}>Legal</h2>
              <ul className="mt-2">
                {FOOTER_LEGAL.map(({ label, href }) => (
                  <li key={label}>
                    <Link href={href} className={COLUMN_LINK}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line pt-[18px] text-[11.5px] text-ink-body md:mt-14 md:pt-6 md:text-[13.5px]">
          <p>© {year} VisaWadi. All rights reserved.</p>
          <ul className="hidden items-center gap-x-6 md:flex">
            {FOOTER_LEGAL.map(({ label, href }) => (
              <li key={label}>
                <Link href={href} className={`underline-offset-4 hover:text-ink hover:underline ${FOCUS}`}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </footer>
  );
}
