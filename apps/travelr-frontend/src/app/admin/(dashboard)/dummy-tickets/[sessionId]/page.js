'use client';
import AdminDummyTicketDetailPage from '@travel-suite/frontend-shared/pages/admin/AdminDummyTicketDetailPage';

const brand = {
  label: 'Travelr',
  website: 'www.travelr.ae',
  websiteUrl: 'https://www.travelr.ae',
};

export default function Page() {
  return <AdminDummyTicketDetailPage brand={brand} />;
}
