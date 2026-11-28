'use client';

import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { useContext, useState, useRef, useTransition, Fragment } from 'react';
import { PlaneLandingIcon, PlaneTakeoff } from 'lucide-react';
import { trackFlightSearch } from '../../../utils/analytics';
import { TicketContext } from '../../../contexts/TicketContext.js';
import SelectAirport from '../../form-elements/v1/SelectAirport';
import DatePicker from '../../form-elements/v1/DatePicker';
import Counter from '../../form-elements/v1/Counter';
import FieldError from '../../form-elements/v2/FieldError';
import { todayDateOnlyDubai, compareDateOnly } from '../../../utils/dates';

const MAX_PASSENGERS = 9;

const CARD_CLASS =
  'm-0 py-7 px-4 md:p-6 rounded-2xl shadow-[0px_0px_10px_0px_rgba(0,0,0,0.1)] bg-white flex flex-col gap-4';

export default function TicketForm({ card = true, editMode = false, onSubmitted }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errors, setErrors] = useState({});
  const fromRef = useRef(null);
  const toRef = useRef(null);
  const departureRef = useRef(null);
  const returnRef = useRef(null);

  const ticket = useContext(TicketContext);
  const [draft, setDraft] = useState(() => pickSearch(ticket));
  const { type, from, to, departureDate, returnDate, quantity } = editMode ? draft : ticket;

  const setters = {
    type: ticket.setType,
    from: ticket.setFrom,
    to: ticket.setTo,
    departureDate: ticket.setDepartureDate,
    returnDate: ticket.setReturnDate,
    quantity: ticket.setQuantity,
  };

  function update(field, value) {
    if (editMode) setDraft((prev) => ({ ...prev, [field]: value }));
    else setters[field](value);
  }

  const totalPassengers = quantity.adults + quantity.children + quantity.infants;
  const snapshot = JSON.stringify({ type, from, to, departureDate, returnDate, quantity });
  const initialSnapshot = useRef(snapshot);
  const isDirty = snapshot !== initialSnapshot.current;
  const submitLabel = isPending ? 'Searching…' : editMode && isDirty ? 'Update' : 'Search Flights →';

  function buildErrors() {
    const next = {};
    if (!from) next.from = 'Select a departure airport';
    if (!to) next.to = 'Select a destination airport';
    if (!departureDate) next.departureDate = 'Select a departure date';
    if (type === 'Return' && !returnDate) next.returnDate = 'Select a return date';
    if (
      type === 'Return' &&
      departureDate &&
      returnDate &&
      compareDateOnly(returnDate, departureDate) < 0
    ) {
      next.returnDate = 'Your return date cannot be before your departure date';
    }
    return next;
  }

  function focusFirstError(next) {
    const order = [
      ['from', fromRef],
      ['to', toRef],
      ['departureDate', departureRef],
      ['returnDate', returnRef],
    ];
    for (const [key, ref] of order) {
      if (next[key] && ref.current) {
        ref.current.focus();
        ref.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }
  }

  function clearError(field) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const { [field]: _removed, ...rest } = prev;
      void _removed;
      return rest;
    });
  }

  function handleFieldChange(field, value) {
    update(field, value);
    if (field === 'departureDate' && value && returnDate && compareDateOnly(returnDate, value) < 0) {
      update('returnDate', '');
      clearError('returnDate');
    }
    if (value && errors[field]) clearError(field);
  }

  function handleTripType(value) {
    handleFieldChange('type', value);
    if (value !== 'Return') clearError('returnDate');
  }

  function handleQuantityChange(field, value) {
    const updatedQuantity = {
      ...quantity,
      [field]: quantity[field] + value,
    };

    const nextTotal =
      updatedQuantity.adults + updatedQuantity.children + updatedQuantity.infants;

    if (nextTotal > MAX_PASSENGERS) {
      toast.error(`You can book up to ${MAX_PASSENGERS} passengers per reservation.`);
      return;
    }
    if (updatedQuantity.infants > updatedQuantity.adults) {
      toast.error('Each infant needs an adult travelling with them.');
      return;
    }

    update('quantity', updatedQuantity);
  }

  const handleFormSubmit = e => {
    e.preventDefault();
    const next = buildErrors();
    if (Object.keys(next).length > 0) {
      setErrors(next);
      focusFirstError(next);
      return;
    }
    setErrors({});
    trackFlightSearch({
      type,
      from,
      to,
      departureDate,
      returnDate,
      quantity,
    });
    if (editMode) {
      Object.entries(draft).forEach(([field, value]) => setters[field](value));
    }
    onSubmitted?.();
    startTransition(() => {
      router.push('/booking/select-flights');
    });
  };

  return (
    <form
      onSubmit={handleFormSubmit}
      noValidate
      className={card ? CARD_CLASS : 'flex flex-col gap-4'}
    >
      <div className="flex flex-col gap-1.5">
        <span className="sr-only" id="tripType-label">
          Trip type
        </span>
        <div
          className="flex gap-2"
          role="radiogroup"
          aria-labelledby="tripType-label"
        >
          {['One Way', 'Return'].map(tripType => (
            <label
              key={tripType}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl border text-sm font-semibold cursor-pointer transition-colors ${
                type === tripType
                  ? 'bg-primary-50 text-primary-700 border-primary-300'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-primary-300'
              }`}
            >
              <input
                type="radio"
                name="tripType"
                value={tripType}
                checked={type === tripType}
                onChange={() => handleTripType(tripType)}
                className="sr-only"
              />
              {tripType}
            </label>
          ))}
        </div>
      </div>

      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="ticket-from" className="text-xs text-gray-500 font-medium">
            From
          </label>
          <SelectAirport
            id="ticket-from"
            value={from || ''}
            onChange={airport => handleFieldChange('from', airport)}
            icon={<PlaneTakeoff size={19} className="text-gray-500" />}
            error={errors.from}
            inputRef={fromRef}
          />
          {errors.from && <FieldError>{errors.from}</FieldError>}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="ticket-to" className="text-xs text-gray-500 font-medium">
            To
          </label>
          <SelectAirport
            id="ticket-to"
            value={to || ''}
            onChange={airport => handleFieldChange('to', airport)}
            icon={<PlaneLandingIcon size={19} className="text-gray-500" />}
            error={errors.to}
            inputRef={toRef}
          />
          {errors.to && <FieldError>{errors.to}</FieldError>}
        </div>
      </div>

      <div
        className={`grid gap-3 ${
          type === 'Return' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-gray-500 font-medium">Departure date</label>
          <DatePicker
            value={departureDate}
            onChange={date => handleFieldChange('departureDate', date)}
            minDate={todayDateOnlyDubai()}
            placeholder="Select date"
            error={errors.departureDate}
            inputRef={departureRef}
          />
          {errors.departureDate && <FieldError>{errors.departureDate}</FieldError>}
        </div>

        {type === 'Return' && (
          <div className="flex flex-col gap-1.5">
            <label className="text-xs text-gray-500 font-medium">Return date</label>
            <DatePicker
              value={returnDate}
              onChange={date => handleFieldChange('returnDate', date)}
              minDate={departureDate || todayDateOnlyDubai()}
              markedDate={departureDate}
              markedLabel="Departure"
              placeholder="Select date"
              error={errors.returnDate}
              inputRef={returnRef}
            />
            {errors.returnDate && <FieldError>{errors.returnDate}</FieldError>}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs text-gray-500 font-medium">
          Passengers
          {totalPassengers > 0 && (
            <span className="ml-1 text-primary-600 font-semibold">
              ({totalPassengers})
            </span>
          )}
        </label>
        <div className="border border-gray-200 rounded-xl px-4 py-3 flex flex-col gap-3">
          {PASSENGER_CATEGORIES.map(({ label, ageRange, field, min }, i) => (
            <Fragment key={field}>
              {i > 0 && <div className="border-t border-gray-100" />}
              <Counter
                ageGroup={label}
                age={ageRange}
                min={min}
                value={quantity[field]}
                onAdd={() => handleQuantityChange(field, 1)}
                onSubtract={() => handleQuantityChange(field, -1)}
              />
            </Fragment>
          ))}
        </div>
      </div>

      <p className="text-xs text-gray-500">
        We reserve flights, we do not buy them. A reservation supports your visa
        file; it does not guarantee approval.
      </p>

      <button
        type="submit"
        disabled={isPending}
        className="w-full bg-primary-700 hover:bg-primary-800 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-bold py-3.5 rounded-xl text-center transition-colors"
      >
        {submitLabel}
      </button>
    </form>
  );
}

const pickSearch = ({ type, from, to, departureDate, returnDate, quantity }) => ({
  type, from, to, departureDate, returnDate, quantity,
});

const PASSENGER_CATEGORIES = [
  { label: 'Adults', ageRange: '(12+)', field: 'adults', min: 1 },
  { label: 'Children', ageRange: '(2 - 11)', field: 'children', min: 0 },
  { label: 'Infants', ageRange: '(0 - 1)', field: 'infants', min: 0 },
];
