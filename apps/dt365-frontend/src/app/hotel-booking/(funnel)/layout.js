import HotelLayout from '@travel-suite/frontend-shared/layouts/HotelLayout';
import { buildMetadata } from '@/lib/schema';

export const metadata = buildMetadata({
  title: 'Hotel Reservation - Dummy Ticket 365',
  description: 'Complete your hotel reservation booking flow.',
  canonical: 'https://www.dummyticket365.com/hotel-booking/select-hotel',
  robots: { index: false, follow: false },
});

export default function HotelFunnelLayout({ children }) {
  return <HotelLayout>{children}</HotelLayout>;
}
