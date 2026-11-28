'use client';
import AdminDummyTicketDetailPage from '@travel-suite/frontend-shared/pages/admin/AdminDummyTicketDetailPage';

const brand = {
  label: 'OnwardTicket365',
  website: 'onwardticket365.com',
  websiteUrl: 'https://onwardticket365.com',
};

export default function Page() {
  return <AdminDummyTicketDetailPage brand={brand} />;
}
