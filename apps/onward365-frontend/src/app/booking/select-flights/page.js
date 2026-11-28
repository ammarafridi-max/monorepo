'use client';

import TicketSelectFlightsPage from '@travel-suite/frontend-shared/pages/client/TicketSelectFlightsPage';
import { supportEmail } from '@/config';

export default function Page() {
  return <TicketSelectFlightsPage supportEmail={supportEmail} searchPath="/#book" />;
}
