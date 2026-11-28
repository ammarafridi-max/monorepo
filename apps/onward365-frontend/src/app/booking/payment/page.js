'use client';

import TicketPaymentPage from '@travel-suite/frontend-shared/pages/client/TicketPaymentPage';
import { supportEmail } from '@/config';

export default function Page() {
  return <TicketPaymentPage supportEmail={supportEmail} productNoun="onward ticket" />;
}
