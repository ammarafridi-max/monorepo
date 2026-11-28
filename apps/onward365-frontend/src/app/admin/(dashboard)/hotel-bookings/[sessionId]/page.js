'use client';

import AdminHotelBookingDetailPage from '@travel-suite/frontend-shared/pages/admin/AdminHotelBookingDetailPage';

const brand = { label: 'OnwardTicket365', website: 'onwardticket365.com', websiteUrl: 'https://onwardticket365.com' };

export default function Page() {
  return <AdminHotelBookingDetailPage brand={brand} />;
}
