import TicketLayout from '@travel-suite/frontend-shared/layouts/TicketLayout';

export const metadata = {
  title: 'Book an onward ticket',
  robots: { index: false, follow: false },
};

export default function BookingLayout({ children }) {
  return <TicketLayout>{children}</TicketLayout>;
}
