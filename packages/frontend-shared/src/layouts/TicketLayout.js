'use client';

import { useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Calendar, Check, Pencil, PlaneTakeoff, Users, X } from 'lucide-react';
import Link from 'next/link';
import BookingStepperMobile from '../components/shared/BookingStepperMobile.js';
import Container from '../components/shared/layout/Container.js';
import { TicketContext } from '../contexts/TicketContext.js';
import { formatDateShort } from '../utils/dates.js';
import TicketForm from '../components/forms/v2/TicketForm.js';

const TICKET_STEPS = [
  { id: 1, label: 'Select Flights', path: '/booking/select-flights' },
  { id: 2, label: 'Review Details', path: '/booking/review-details' },
  { id: 3, label: 'Payment',        path: '/booking/payment' },
];

export default function TicketLayout({ children }) {
  return (
    <div className="flex flex-col min-h-screen bg-gray-50 text-gray-900 font-sans">
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <StepperDesktop />
        <BookingStepperMobile steps={TICKET_STEPS} />
      </div>
      <TripSummaryBar />
      <main className="flex-1 pb-24">
        <div className="w-[95%] lg:w-[70%] mx-auto py-6">{children}</div>
      </main>
    </div>
  );
}

function StepperDesktop() {
  const pathname = usePathname();
  const currentIndex = TICKET_STEPS.findIndex((s) => s.path === pathname);

  return (
    <div className="hidden lg:flex items-center justify-center max-w-3xl mx-auto px-6 py-5">
      {TICKET_STEPS.map((step, i) => {
        const isDone   = i < currentIndex;
        const isActive = i === currentIndex;

        return (
          <div key={step.id} className="flex items-center">
            <Link
              href={isDone || isActive ? step.path : '#'}
              onClick={(e) => { if (!isDone && !isActive) e.preventDefault(); }}
              className={`flex flex-col items-center gap-2 ${!isDone && !isActive ? 'cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                  isDone   ? 'bg-primary-700 text-white' :
                  isActive ? 'bg-gray-900 text-white'   :
                             'bg-gray-100 text-gray-400'
                }`}
              >
                {isDone ? <Check size={13} strokeWidth={3} /> : i + 1}
              </div>
              <span
                className={`text-xs font-semibold whitespace-nowrap transition-colors ${
                  isDone   ? 'text-primary-700' :
                  isActive ? 'text-gray-900'    :
                             'text-gray-400'
                }`}
              >
                {step.label}
              </span>
            </Link>

            {i < TICKET_STEPS.length - 1 && (
              <div
                className={`w-24 h-px mb-4 mx-3 transition-colors ${i < currentIndex ? 'bg-primary-300' : 'bg-gray-200'}`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function TripSummaryBar() {
  const { type, from, to, departureDate, returnDate, quantity } = useContext(TicketContext);
  const [editing, setEditing] = useState(false);

  if (!from && !to && !departureDate) return null;

  const isReturn = type === 'Return';
  const route = [from, to].filter(Boolean).join(isReturn ? ' ⇄ ' : ' → ');
  const dates = [departureDate, isReturn ? returnDate : null]
    .filter(Boolean)
    .map(formatDateShort)
    .join(' — ');
  const travellers = [
    quantity?.adults > 0 && `${quantity.adults} Adult${quantity.adults > 1 ? 's' : ''}`,
    quantity?.children > 0 && `${quantity.children} Child${quantity.children > 1 ? 'ren' : ''}`,
    quantity?.infants > 0 && `${quantity.infants} Infant${quantity.infants > 1 ? 's' : ''}`,
  ]
    .filter(Boolean)
    .join(', ');

  const items = [
    route && { icon: PlaneTakeoff, text: route, strong: true },
    dates && { icon: Calendar, text: dates },
    travellers && { icon: Users, text: travellers },
  ].filter(Boolean);

  return (
    <div className="bg-white border-b border-gray-100">
      <Container className="max-w-5xl py-2 flex items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-x-2 overflow-x-auto whitespace-nowrap text-[11px] text-gray-600 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map(({ icon: Icon, text, strong }, i) => (
          <div key={text} className="flex shrink-0 items-center gap-2">
            {i > 0 && <span className="text-gray-300">·</span>}
            <span className="flex items-center gap-1">
              <Icon size={12} className="text-primary-500 shrink-0" />
              <span className={strong ? 'font-medium' : ''}>{text}</span>
            </span>
          </div>
        ))}
        </div>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="flex shrink-0 items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 text-[11px] font-semibold text-gray-700 hover:border-primary-300 hover:text-primary-700 transition-colors cursor-pointer"
        >
          <Pencil size={11} />
          Edit
        </button>
      </Container>
      {editing && <EditTripModal onClose={() => setEditing(false)} />}
    </div>
  );
}

function EditTripModal({ onClose }) {
  const { setDepartureFlight, setReturnFlight } = useContext(TicketContext);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setEntered(true));
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  function applied() {
    setDepartureFlight('');
    setReturnFlight('');
    onClose();
  }

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div
      className={`fixed inset-0 z-[10000] flex items-end justify-center bg-black/60 p-0 transition-opacity duration-200 sm:items-center sm:p-4 ${entered ? 'opacity-100' : 'opacity-0'}`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Edit your search"
    >
      <div
        className={`relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl transition-transform duration-200 sm:rounded-2xl sm:p-6 ${entered ? 'translate-y-0' : 'translate-y-4'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-gray-900">Edit your search</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
        <TicketForm card={false} editMode onSubmitted={applied} />
      </div>
    </div>
  );
}
