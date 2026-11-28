'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { HelpCircle, Mail, Plane } from 'lucide-react';
import { CurrencyProvider } from '@travel-suite/frontend-shared/contexts/CurrencyContext';
import { TicketProvider } from '@travel-suite/frontend-shared/contexts/TicketContext';
import AppLayout from '@travel-suite/frontend-shared/layouts/AppLayout';
import AnalyticsInit from '@travel-suite/frontend-shared/components/shared/AnalyticsInit';
import { brand, policies, supportEmail } from '@/config';

const LIGHT_HEADER_ROUTES = ['/booking', ...policies.map(([, href]) => href)];
const BOOKING_ROUTES = ['/booking'];

const TICKET_COLUMNS = [
  {
    title: 'Onward Ticket',
    links: [
      { name: 'Book an onward ticket', link: '/' },
      { name: 'How it works', link: '/#process' },
      { name: 'Pricing', link: '/#pricing' },
      { name: 'FAQ', link: '/#faq' },
    ],
  },
  {
    title: 'Policies',
    links: policies.map(([name, link]) => ({ name, link })),
  },
];

const pages = [
  {
    name: 'Onward Ticket',
    links: ['/', '/booking/select-flights', '/booking/review-details', '/booking/payment'],
    icon: <Plane size={18} />,
  },
  { name: 'FAQ', links: ['/#faq'], icon: <HelpCircle size={18} /> },
  { name: 'Email Us', links: [`mailto:${supportEmail}`], icon: <Mail size={18} /> },
];

const footerLinkGroups = TICKET_COLUMNS.map(({ title, links }) => ({
  title,
  links: links.map(({ name, link }) => ({ label: name, href: link })),
}));

const fallbackCurrencies = [{ code: 'USD', name: 'US Dollar', symbol: '$', rate: 1, isBaseCurrency: true }];

export default function Providers({ children }) {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith('/admin');
  const headerOnDark = !LIGHT_HEADER_ROUTES.some((route) => pathname?.startsWith(route));
  const headerSpacer = BOOKING_ROUTES.some((route) => pathname?.startsWith(route));
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 300 * 1000 } } }),
  );

  if (isAdminRoute) {
    return (
      <>
        <Toaster />
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      </>
    );
  }

  return (
    <>
      <AnalyticsInit />
      <Toaster />
      <QueryClientProvider client={queryClient}>
        <CurrencyProvider defaultCode="USD" fallbackCurrencies={fallbackCurrencies}>
          <TicketProvider>
            <AppLayout
              brandName={brand.name}
              copyrightName={brand.name}
              logoAlt={`${brand.name} Logo`}
              pages={pages}
              footerLinkGroups={footerLinkGroups}
              email={supportEmail}
              onDark={headerOnDark}
              headerSpacer={headerSpacer}
            >
              {children}
            </AppLayout>
          </TicketProvider>
        </CurrencyProvider>
      </QueryClientProvider>
    </>
  );
}
