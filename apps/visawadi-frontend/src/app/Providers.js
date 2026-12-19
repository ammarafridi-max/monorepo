"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";
import { usePathname } from "next/navigation";
import { Globe } from "lucide-react";
import { UserAuthContext } from "@travel-suite/frontend-shared/contexts/AuthContextBase";
import AppMegaLayout from "@travel-suite/frontend-shared/layouts/AppMegaLayout";
import ServiceWorker from "@/components/app/ServiceWorker";
import HomeShell from "@/components/layout/HomeShell";
import { LP_BRAND } from "@/lib/lp";
import { UserAuthProvider } from "@travel-suite/frontend-shared/contexts/UserAuthContext";
import Footer from "@travel-suite/frontend-shared/components/sections/v2/Footer";
import StickyWhatsApp from "@travel-suite/frontend-shared/components/ui/v2/StickyWhatsApp";
import AnalyticsInit from "@travel-suite/frontend-shared/components/shared/AnalyticsInit";
import {
  EMAIL,
  WHATSAPP_NUMBER,
  WHATSAPP_URL,
  ADDRESS,
  GMB_URL,
  SOCIALS,
} from "@/config/contact";

const BRAND = "VisaWadi";

const visawadiFooter = (
  <Footer
    brand={BRAND}
    logoSrc="/brand-logo-light.png"
    logoWidth={985}
    logoHeight={220}
    logoAlt={BRAND}
    description="Visa application support for UAE residents. We prepare the file, check every document, and follow it to a decision."
    copyright={`© ${new Date().getFullYear()} ${BRAND}. All rights reserved.`}
    socials={SOCIALS}
    address={ADDRESS}
    addressHref={GMB_URL}
    columns={[
      {
        heading: "Visa Assistance",
        links: [
          { label: "All Destinations", href: "/uae" },
          { label: "Schengen Visa", href: "/uae/visa/schengen" },
          { label: "United Kingdom", href: "/uae/visa/united-kingdom" },
          { label: "United States", href: "/uae/visa/usa" },
          { label: "Canada", href: "/uae/visa/canada" },
          { label: "Saudi Arabia", href: "/uae/visa/saudi-arabia" },
        ],
      },
      {
        heading: "Schengen Countries",
        links: [
          { label: "Austria", href: "/uae/visa/austria-visa" },
          { label: "Czech Republic", href: "/uae/visa/czech-republic-visa" },
          { label: "France", href: "/uae/visa/france-visa" },
          { label: "Germany", href: "/uae/visa/germany-visa" },
          { label: "Greece", href: "/uae/visa/greece-visa" },
          { label: "Italy", href: "/uae/visa/italy-visa" },
          { label: "Netherlands", href: "/uae/visa/netherlands-visa" },
          { label: "Portugal", href: "/uae/visa/portugal-visa" },
          { label: "Spain", href: "/uae/visa/spain-visa" },
          { label: "Switzerland", href: "/uae/visa/switzerland-visa" },
        ],
      },
      {
        heading: "Company",
        links: [
          { label: "About Us", href: "/about" },
          { label: "Blog", href: "/blog" },
          { label: "Contact Us", href: "/contact" },
          { label: "Privacy Policy", href: "/privacy-policy" },
          { label: "Terms & Conditions", href: "/terms-and-conditions" },
        ],
      },
    ]}
  />
);

const defaultPages = [
  {
    name: "Visa Assistance",
    links: ["/uae"],
    mega: {
      layout: "tabs",
      columns: [
        {
          heading: "For UAE Residents",
          items: [
            {
              Icon: Globe,
              label: "All Destinations",
              desc: "Browse every visa service we offer",
              href: "/uae",
            },
            {
              flag: "european_union",
              label: "Schengen Visa",
              desc: "Access 29 European countries with one visa",
              href: "/uae/visa/schengen",
            },
            {
              flag: "at",
              label: "Austria",
              desc: "Schengen visa handled through VFS Global Austria",
              href: "/uae/visa/austria-visa",
            },
            {
              flag: "cz",
              label: "Czech Republic",
              desc: "Schengen visa handled through VFS Global Czech Republic",
              href: "/uae/visa/czech-republic-visa",
            },
            {
              flag: "fr",
              label: "France",
              desc: "Schengen visa handled through VFS Global France",
              href: "/uae/visa/france-visa",
            },
            {
              flag: "de",
              label: "Germany",
              desc: "Schengen visa handled through VFS Global Germany",
              href: "/uae/visa/germany-visa",
            },
            {
              flag: "gr",
              label: "Greece",
              desc: "Schengen visa handled through VFS Global Greece",
              href: "/uae/visa/greece-visa",
            },
            {
              flag: "it",
              label: "Italy",
              desc: "Schengen visa handled through VFS Global Italy",
              href: "/uae/visa/italy-visa",
            },
            {
              flag: "nl",
              label: "Netherlands",
              desc: "Schengen visa handled through VFS Global Netherlands",
              href: "/uae/visa/netherlands-visa",
            },
            {
              flag: "pt",
              label: "Portugal",
              desc: "Schengen visa handled through VFS Global Portugal",
              href: "/uae/visa/portugal-visa",
            },
            {
              flag: "es",
              label: "Spain",
              desc: "Schengen visa handled through BLS Spain",
              href: "/uae/visa/spain-visa",
            },
            {
              flag: "ch",
              label: "Switzerland",
              desc: "Schengen visa handled through VFS Global Switzerland",
              href: "/uae/visa/switzerland-visa",
            },
            {
              flag: "gb",
              label: "United Kingdom",
              desc: "Tourism, business, and family visits to the UK",
              href: "/uae/visa/united-kingdom",
            },
            {
              flag: "us",
              label: "United States",
              desc: "B1/B2 visitor visa with interview coaching",
              href: "/uae/visa/usa",
            },
            {
              flag: "ca",
              label: "Canada",
              desc: "Temporary resident visa for tourism and family",
              href: "/uae/visa/canada",
            },
          ],
        },
      ],
    },
  },
  { name: "Visa Check", links: ["/visa-check"] },
  { name: "Blog", links: ["/blog"] },
  { name: "About", links: ["/about"] },
  { name: "Email Us", links: [`mailto:${EMAIL}`] },
];

const GUEST_AUTH = {
  user: null,
  isAuthenticated: false,
  isLoadingAuth: false,
  setUser: () => {},
  refreshUser: async () => {},
};

function GuestAuthProvider({ children }) {
  return (
    <UserAuthContext.Provider value={GUEST_AUTH}>
      {children}
    </UserAuthContext.Provider>
  );
}

export default function Providers({ children }) {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin");
  const isLandingRoute = pathname?.startsWith("/lp/");
  const isApplyRoute = pathname?.startsWith("/apply");
  const AuthProvider = isApplyRoute ? UserAuthProvider : GuestAuthProvider;

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 300 * 1000 } },
      }),
  );

  if (isAdminRoute) {
    return (
      <>
        <Toaster />
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      </>
    );
  }

  if (!isLandingRoute && !isApplyRoute) {
    return (
      <>
        <AnalyticsInit />
        <Toaster />
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <HomeShell>{children}</HomeShell>
            <ServiceWorker />
          </AuthProvider>
        </QueryClientProvider>
      </>
    );
  }

  if (isLandingRoute) {
    return (
      <>
        <AnalyticsInit />
        <Toaster />
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <header className="border-b border-gray-100 bg-white">
              <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
                <span className="text-lg font-extrabold tracking-tight text-gray-900">{LP_BRAND}</span>
                {WHATSAPP_NUMBER && (
                  <a
                    href={WHATSAPP_URL}
                    className="rounded-full bg-primary-700 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-800"
                  >
                    WhatsApp us
                  </a>
                )}
              </div>
            </header>
            <main>{children}</main>
            {WHATSAPP_NUMBER && <StickyWhatsApp phoneNumber={WHATSAPP_NUMBER} />}
          </AuthProvider>
        </QueryClientProvider>
      </>
    );
  }

  return (
    <>
      <AnalyticsInit />
      <Toaster />
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <AppMegaLayout
            pages={defaultPages}
            logoSrc="/brand-logo-dark.png"
            logoWidth={985}
            logoHeight={220}
            logoAlt={BRAND}
            footer={visawadiFooter}
            showCurrency={false}
            loginHref={null}
            signupHref={null}
            cta={{ label: "Check your visa", href: "/visa-check" }}
            ctaOnMobile={false}
          >
            <main>{children}</main>
          </AppMegaLayout>
          <ServiceWorker />
        </AuthProvider>
      </QueryClientProvider>
    </>
  );
}
