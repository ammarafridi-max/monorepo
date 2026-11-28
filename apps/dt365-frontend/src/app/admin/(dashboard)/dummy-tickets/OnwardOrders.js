'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@travel-suite/frontend-shared/services/apiClient';
import SendReservationModal from '@travel-suite/frontend-shared/components/admin/SendReservationModal';
import { convertToDubaiDate } from '@travel-suite/frontend-shared/utils/dates';

const url = '/api/admin/fulfillment/orders';
const brand = {
  label: 'OnwardTicket365',
  website: 'onwardticket365.com',
  websiteUrl: 'https://onwardticket365.com',
  senderEmail: 'info@onwardticket365.com',
};

const deliveryLabels = {
  PENDING: 'Pending',
  PREPARING: 'Preparing PDF',
  SENDING: 'Sending',
  FAILED: 'Failed · retry available',
  REVIEW: 'Check Brevo',
  SENT: 'Sent',
};

async function sendReservation({ sessionId, subject, body, file }) {
  const payload = new FormData();
  payload.set('subject', subject);
  payload.set('body', body);
  payload.set('file', file);
  return apiFetch(`${url}/${encodeURIComponent(sessionId)}/send-reservation`, {
    method: 'POST', body: payload,
  });
}

const button = 'rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 disabled:opacity-40';

function BrandBadge() {
  return <span className="rounded-full bg-orange-50 px-2 py-1 text-xs font-semibold text-orange-800">{brand.label}</span>;
}

export default function OnwardOrders({ agent }) {
  const [page, setPage] = useState(1);
  const [orderId, setOrderId] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const queue = useQuery({
    queryKey: ['onward-fulfillment', agent?._id, page],
    queryFn: ({ signal }) => apiFetch(`${url}?page=${page}`, { signal }),
    refetchInterval: 30_000,
  });
  const details = useQuery({
    queryKey: ['onward-fulfillment-detail', agent?._id, orderId],
    queryFn: ({ signal }) => apiFetch(`${url}/${encodeURIComponent(orderId)}`, { signal }),
    enabled: Boolean(orderId),
    gcTime: 0,
    refetchInterval: query => ['PREPARING', 'SENDING'].includes(query.state.data?.deliveryStatus) ? 4000 : false,
    retry: false,
  });
  const order = details.data;
  const canSend = order?.sendingEnabled && order.paymentStatus === 'PAID' &&
    !['DELIVERED', 'REFUNDED'].includes(order.orderStatus) && ['PENDING', 'FAILED'].includes(order.deliveryStatus);
  const queuedOrders = queue.data?.orders ?? [];

  if (orderId) {
    return (
      <section className="space-y-4">
        <button type="button" className={button} onClick={() => setOrderId(null)}>Back to orders</button>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-extrabold">Order details</h2>
          <BrandBadge />
        </div>
        <p className="break-all text-sm text-gray-600">{orderId}</p>
        {details.isPending && <p role="status">Loading order…</p>}
        {details.isError && (
          <div role="alert" className="space-y-2">
            <p>Could not load this OnwardTicket365 order.</p>
            <button type="button" className={button} onClick={() => details.refetch()}>Retry</button>
          </div>
        )}
        {order && !details.isError && (
          <>
            <OrderDetails order={order} />
            {order.deliveryStatus === 'REVIEW' && (
              <p role="alert" className="text-sm text-amber-800">Check the previous attempt in Brevo. Its outcome could not be confirmed.</p>
            )}
            <button type="button" className={button} disabled={!order.email} onClick={() => setPreviewOpen(true)}>
              {canSend ? 'Send reservation' : 'Preview reservation email'}
            </button>
            <SendReservationModal open={previewOpen} onClose={() => setPreviewOpen(false)}
              ticket={order} agentName={agent?.name} brand={brand} previewOnly={!canSend}
              send={sendReservation} onSendSettled={() => {
                void details.refetch();
                void queue.refetch();
              }} />
          </>
        )}
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-extrabold">OnwardTicket365 orders</h2>
      {queue.isPending && <p role="status">Loading orders…</p>}
      {queue.isError && (
        <div role="alert" className="space-y-2">
          <p>Could not load the OnwardTicket365 queue.</p>
          <button type="button" className={button} onClick={() => queue.refetch()}>Retry</button>
        </div>
      )}
      {queue.isSuccess && queuedOrders.length === 0 && <p>No orders on this page.</p>}
      {queuedOrders.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>{['Order ID', 'Brand', 'Paid at (Dubai)', 'Scheduled delivery', 'Queue status'].map(label =>
                <th key={label} scope="col" className="px-4 py-3">{label}</th>,
              )}</tr>
            </thead>
            <tbody>
              {queuedOrders.map(entry => (
                <tr key={entry.sourceOrderId} className="border-t border-gray-100">
                  <td className="px-4 py-3">
                    <button type="button" className="font-semibold text-primary-700 underline"
                      onClick={() => { setPreviewOpen(false); setOrderId(entry.sourceOrderId); }}>
                      {entry.sourceOrderId}
                    </button>
                  </td>
                  <td className="px-4 py-3"><BrandBadge /></td>
                  <td className="px-4 py-3">{convertToDubaiDate(entry.paidAt)}</td>
                  <td className="px-4 py-3">{entry.deliveryDate || '—'}</td>
                  <td className="px-4 py-3">{deliveryLabels[entry.status] ?? entry.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(page > 1 || queue.data?.hasNextPage) && (
        <nav aria-label="OnwardTicket365 order pages" className="flex items-center gap-3">
          <button type="button" className={button} disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span className="text-sm">Page {page}</span>
          <button type="button" className={button} disabled={!queue.data?.hasNextPage} onClick={() => setPage(page + 1)}>Next</button>
        </nav>
      )}
    </section>
  );
}

function OrderDetails({ order }) {
  const fields = [
    ['Customer email', order.email],
    ['Phone', [order.phoneNumber?.code, order.phoneNumber?.digits].filter(Boolean).join(' ')],
    ['Trip type', order.type],
    ['Route', [order.from, order.to].filter(Boolean).join(' → ')],
    ['Departure date', order.departureDate],
    ['Return date', order.returnDate],
    ['Validity', order.ticketValidity],
    ['Delivery', order.ticketDelivery?.immediate ? 'Immediate' : order.ticketDelivery?.deliveryDate],
    ['Payment status', order.paymentStatus],
    ['Order status', order.orderStatus],
    ['Email status', deliveryLabels[order.deliveryStatus]],
    ['Sent at (Dubai)', order.reservationSentAt && convertToDubaiDate(order.reservationSentAt)],
    ['Special requests', order.message],
  ];
  return (
    <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
      <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {fields.filter(([, value]) => value).map(([label, value]) => (
          <div key={label}>
            <dt className="font-semibold text-gray-600">{label}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <div>
        <h3 className="text-sm font-semibold">Passengers</h3>
        <ul className="text-sm">
          {order.passengers?.map((passenger, index) => (
            <li key={passenger._id ?? index}>
              {[passenger.title, passenger.firstName, passenger.lastName].filter(Boolean).join(' ')}
            </li>
          ))}
        </ul>
      </div>
      {[
        ['Outbound flight', order.flightDetails?.departureFlight],
        ['Return flight', order.flightDetails?.returnFlight],
      ].map(([label, flight]) => flight?.segments?.length > 0 && (
        <div key={label}>
          <h3 className="text-sm font-semibold">{label}</h3>
          <ul className="space-y-1 text-sm">
            {flight.segments.map((segment, index) => (
              <li key={segment._id ?? index}>
                {segment.carrierCode}{segment.flightNumber} · {segment.departure?.iataCode} ({segment.departure?.date} {segment.departure?.time}) → {segment.arrival?.iataCode} ({segment.arrival?.date} {segment.arrival?.time})
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
