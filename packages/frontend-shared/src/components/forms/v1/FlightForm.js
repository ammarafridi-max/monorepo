'use client';

import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useSaveDummyTicket } from '../../../hooks/dummy-tickets/useSaveDummyTicket';
import { isEmail } from 'validator';
import { TicketContext } from '../../../contexts/TicketContext.js';
import Input from '../../form-elements/v1/Input';
import Label from '../../form-elements/v1/Label';
import DatePicker from '../../form-elements/v1/DatePicker';
import SelectTitle from '../../form-elements/v1/SelectTitle';
import TextArea from '../../form-elements/v1/TextArea';
import Email from '../../form-elements/v1/Email';
import PhoneInput from '../../form-elements/v1/PhoneInput';
import PrimaryButton from '../../ui/v1/PrimaryButton';
import FieldError from '../../ui/v1/FieldError';
import SegmentedRadioGroup from '../../form-elements/v1/SegmentedRadioGroup';
import { Baby, CalendarClock, CalendarRange, CheckCircle2, Mail, MessageSquareText, Phone, Send, TriangleAlert, User, Zap } from 'lucide-react';

import { useDummyTicketPricing } from '../../../hooks/pricing/useDummyTicketPricing';
import { trackAddToCart } from '../../../utils/analytics';
import { newEventKey, pixelLead } from '../../../utils/pixel';
import { normalizePricingOptions } from '../../../utils/dummyTicketPricing';
import { useCurrency } from '../../../contexts/CurrencyContext.js';
import { normalizeAmount } from '../../../utils/currency';
import { todayDateOnlyDubai, compareDateOnly, addDaysDateOnly, formatDateShort } from '../../../utils/dates';

const validityDays = (value) => parseInt(String(value), 10) || 0;

function withAvailability(options, daysToDeparture) {
  if (daysToDeparture === null || options.length === 0) {
    return options.map((option) => ({ ...option, disabled: false }));
  }
  const shortest = options.reduce((a, b) =>
    validityDays(a.value) <= validityDays(b.value) ? a : b,
  );
  return options.map((option) => {
    const disabled =
      option.value !== shortest.value && validityDays(option.value) > daysToDeparture;
    return {
      ...option,
      disabled,
      disabledReason: disabled
        ? `Your departure is in ${daysToDeparture} day${daysToDeparture === 1 ? '' : 's'}, so a ${option.label} reservation would outlast the flight.`
        : undefined,
    };
  });
}

const FormRow = ({ children }) => (
  <div className="block lg:grid lg:grid-cols-2 lg:gap-2.5">{children}</div>
);
const FormItem = ({ children }) => (
  <div className="w-full flex flex-col gap-1.5 mb-5">{children}</div>
);

export default function FlightForm() {
  const [errors, setErrors] = useState({});
  const formRef = useRef(null);
  const { saveDummyTicket, isSavingDummyTicket } = useSaveDummyTicket();
  const { selectedCurrency, formatMoney } = useCurrency();
  const { pricing, isLoadingPricing, isErrorPricing } = useDummyTicketPricing(selectedCurrency?.code);
  const {
    type,
    from,
    to,
    departureDate,
    returnDate,
    quantity,
    passengers,
    email,
    phoneNumber,
    message,
    ticketValidity,
    ticketPrice,
    receiveNow,
    deliveryDate,
    departureFlight,
    returnFlight,
    affiliateAttribution,
    setEmail,
    setPhoneNumber,
    setReceiveNow,
    setDeliveryDate,
    setMessage,
    initializePassengers,
    updatePassengerData,
    updatePricing,
  } = useContext(TicketContext);
  const pricingOptions = useMemo(
    () => normalizePricingOptions(pricing),
    [pricing],
  );
  const daysToDeparture = departureDate
    ? Math.round((new Date(departureDate) - new Date(todayDateOnlyDubai())) / 86_400_000)
    : null;
  const displayPricingOptions = useMemo(
    () =>
      pricingOptions.map((option) => ({
        ...option,
        price: normalizeAmount(formatMoney(option.price, pricing?.currency).amount),
      })),
    [formatMoney, pricing, pricingOptions],
  );
  const availableOptions = useMemo(
    () => withAvailability(displayPricingOptions, daysToDeparture),
    [displayPricingOptions, daysToDeparture],
  );
  const pricingUnavailable = !isLoadingPricing && (isErrorPricing || availableOptions.length === 0);

  useEffect(() => {
    if (quantity && passengers.length === 0) {
      initializePassengers(quantity);
    }
  }, [initializePassengers, quantity, passengers]);

  function passengerError(p) {
    const missing = [];
    if (!p.title) missing.push('title');
    if (!p.firstName) missing.push('first name');
    if (!p.lastName) missing.push('last name');
    return missing.length ? `Enter ${missing.join(', ')}` : null;
  }

  function buildErrors() {
    const next = {};
    passengers.forEach((p, i) => {
      const err = passengerError(p);
      if (err) next[`passenger-${i}`] = err;
    });
    if (!email) next.email = 'Enter your email address';
    else if (!isEmail(email)) next.email = 'Enter a valid email address';
    if (!phoneNumber.code || !phoneNumber.digits) next.phone = 'Enter your phone number';
    const deliveryErr = deliveryDateError();
    if (deliveryErr) next.deliveryDate = deliveryErr;
    return next;
  }

  function deliveryDateError() {
    if (receiveNow) return null;
    if (!deliveryDate) return 'Choose a delivery date';
    if (departureDate && compareDateOnly(deliveryDate, departureDate) > 0) {
      return 'Delivery must be on or before your departure date';
    }
    return null;
  }

  function clearError(key) {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const { [key]: _removed, ...rest } = prev;
      void _removed;
      return rest;
    });
  }

  useEffect(() => {
    passengers.forEach((p, i) => {
      const key = `passenger-${i}`;
      const err = passengerError(p);
      setErrors((prev) => {
        if (!prev[key] || prev[key] === err) return prev;
        if (!err) {
          const { [key]: _removed, ...rest } = prev;
          void _removed;
          return rest;
        }
        return { ...prev, [key]: err };
      });
    });
    if (email && isEmail(email)) clearError('email');
    if (phoneNumber.code && phoneNumber.digits) clearError('phone');
    const deliveryErr = deliveryDateError();
    setErrors((prev) => {
      if (!deliveryErr) {
        if (!prev.deliveryDate) return prev;
        const { deliveryDate: _removed, ...rest } = prev;
        void _removed;
        return rest;
      }
      if (!prev.deliveryDate || prev.deliveryDate === deliveryErr) return prev;
      return { ...prev, deliveryDate: deliveryErr };
    });
  }, [passengers, email, phoneNumber, receiveNow, deliveryDate, departureDate]);

  useEffect(() => {
    const options = availableOptions;
    if (options.length === 0) return;
    const current = options.find((option) => option.value === ticketValidity);
    const enabled = options.filter((option) => !option.disabled);
    const selectedOption =
      current && !current.disabled
        ? current
        : current
          ? enabled[enabled.length - 1] || options[0]
          : enabled[0] || options[0];

    if (!selectedOption) return;

    updatePricing({
      ticketValidity: selectedOption.value,
      ticketPrice: selectedOption.price,
    });
  }, [availableOptions, daysToDeparture, ticketValidity, updatePricing]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (isSavingDummyTicket || pricingUnavailable) return;
    const next = buildErrors();
    if (Object.keys(next).length > 0) {
      setErrors(next);
      const firstKey = Object.keys(next)[0];
      const el = formRef.current?.querySelector(`[data-error-key="${firstKey}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.querySelector('input, [tabindex]')?.focus();
      return;
    }
    setErrors({});
    localStorage.setItem('email', email);
    localStorage.setItem('phoneNumber', JSON.stringify(phoneNumber));

    trackAddToCart({
      tripType: type,
      ticketValidity,
      price: ticketPrice,
      passengers: quantity.adults + quantity.children,
      currency: selectedCurrency?.code || 'AED',
    });
    const leadEventId = newEventKey();
    pixelLead({
      currency: selectedCurrency?.code || 'AED',
      value: parseFloat(((ticketPrice || 0) * (quantity.adults + quantity.children || 1)).toFixed(2)),
      eventId: `dummy-ticket-lead:${leadEventId}`,
    });

    saveDummyTicket({
      leadEventId,
      type,
      from,
      to,
      departureDate,
      returnDate,
      quantity,
      passengers,
      email,
      phoneNumber,
      message,
      ticketValidity,
      currency: selectedCurrency?.code || 'AED',
      affiliateId: affiliateAttribution?.affiliateId || null,
      affiliateCapturedAt: affiliateAttribution?.capturedAt || null,
      ticketDelivery: {
        immediate: receiveNow,
        deliveryDate: receiveNow ? null : deliveryDate,
      },
      flightDetails: {
        departureFlight,
        returnFlight: type === 'One Way' ? null : returnFlight,
      },
    });
  }

  return (
    <form
      ref={formRef}
      noValidate
      className="flex flex-col mt-4 px-2 pt-5 pb-2 border-t border-gray-200 lg:mt-2.5 lg:p-6.25 lg:border-0 lg:rounded-xl lg:bg-gray-100 [&_[data-field]]:bg-transparent [&_[data-field]]:rounded-none [&_[data-field]]:border-0 [&_[data-field]]:border-b [&_[data-field]]:border-gray-400 [&_[data-field]]:py-2 [&_[data-field=plain]]:px-1 [&_[data-field]:focus]:ring-0 [&_[data-field]:focus]:border-primary-600 [&_textarea[data-field]]:bg-gray-100 [&_textarea[data-field]]:px-3 lg:[&_textarea[data-field]]:bg-white [&_textarea[data-field]]:rounded-lg"
      onSubmit={handleSubmit}
    >
      {passengers.length > 0 && (
        <PassengerData
          passengers={passengers}
          updatePassengerData={updatePassengerData}
          errors={errors}
        />
      )}

      <ContactDetails
        email={email}
        setEmail={setEmail}
        phoneNumber={phoneNumber}
        setPhoneNumber={setPhoneNumber}
        errors={errors}
      />

      <TicketValidityOptions
        ticketValidity={ticketValidity}
        updatePricing={updatePricing}
        options={availableOptions}
        currencyCode={selectedCurrency?.code || 'AED'}
        daysToDeparture={daysToDeparture}
      />

      <TicketDelivery
        receiveNow={receiveNow}
        setReceiveNow={setReceiveNow}
        deliveryDate={deliveryDate}
        setDeliveryDate={setDeliveryDate}
        departureDate={departureDate}
        ticketValidity={ticketValidity}
        error={errors.deliveryDate}
      />

      <Message message={message} setMessage={setMessage} />

      {pricingUnavailable && (
        <p className="mt-4 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
          Prices are not available right now, so we cannot take this booking. Please refresh the page or
          email us and we will send you a quote.
        </p>
      )}

      <PrimaryButton
        size="large"
        className="w-full font-medium"
        disabled={isSavingDummyTicket || isLoadingPricing || pricingUnavailable}
      >
        {isSavingDummyTicket ? 'Processing...' : 'Review Your Information'}
      </PrimaryButton>
    </form>
  );
}

function PassengerData({ passengers, updatePassengerData, errors }) {
  let adultCount = 0;
  let childCount = 0;
  let infantCount = 0;

  return (
    <FormRow>
      {passengers.map((passenger, index) => {
        let label =
          passenger.type === 'Adult'
            ? `Adult ${++adultCount}`
            : passenger.type === 'Child'
              ? `Child ${++childCount}`
              : `Infant ${++infantCount}`;

        return (
          <FormItem key={index}>
            <div data-error-key={`passenger-${index}`} className="flex flex-col gap-1.5">
            <Label htmlFor={`passenger-${index}-firstName`} icon={passenger.type === 'Infant' ? <Baby /> : <User />}>{label}</Label>
            <div className="w-full flex gap-2.5">
              <SelectTitle
                ariaLabel={`${label} title`}
                value={passenger.title}
                onChange={(e) =>
                  updatePassengerData(index, 'title', e.target.value)
                }
              />
              <Input
                id={`passenger-${index}-firstName`}
                aria-label={`${label} first name`}
                autoComplete="given-name"
                value={passenger.firstName}
                placeholder="First Name"
                onChange={(e) =>
                  updatePassengerData(index, 'firstName', e.target.value)
                }
              />
              <Input
                id={`passenger-${index}-lastName`}
                aria-label={`${label} last name`}
                autoComplete="family-name"
                value={passenger.lastName}
                placeholder="Last Name"
                onChange={(e) =>
                  updatePassengerData(index, 'lastName', e.target.value)
                }
              />
            </div>
            {errors[`passenger-${index}`] && (
              <FieldError>{errors[`passenger-${index}`]}</FieldError>
            )}
            </div>
          </FormItem>
        );
      })}
    </FormRow>
  );
}

function ContactDetails({ email, setEmail, phoneNumber, setPhoneNumber, errors }) {
  return (
    <FormRow>
      <FormItem>
        <div data-error-key="email" className="flex flex-col gap-1.5">
          <Label htmlFor="email" icon={<Mail />}>Email Address</Label>
          <Email email={email} onChange={(e) => setEmail(e.target.value)} icon={null} />
          {errors.email && <FieldError>{errors.email}</FieldError>}
        </div>
      </FormItem>
      <FormItem>
        <div data-error-key="phone" className="flex flex-col gap-1.5">
          <Label htmlFor="phone" icon={<Phone />}>Phone Number</Label>
          <PhoneInput value={phoneNumber} onChange={setPhoneNumber} inputId="phone" />
          {errors.phone && <FieldError>{errors.phone}</FieldError>}
        </div>
      </FormItem>
    </FormRow>
  );
}

function TicketValidityOptions({
  ticketValidity,
  updatePricing,
  options,
  currencyCode,
  daysToDeparture,
}) {
  const shortNotice =
    daysToDeparture !== null && daysToDeparture <= 30 && options.some((o) => !o.disabled && validityDays(o.value) >= 14);
  const blocked = options.filter((o) => o.disabled);

  const handleChange = (option) => {
    updatePricing({ ticketValidity: option.value, ticketPrice: option.price });
  };

  return (
    <FormItem>
      <Label icon={<CalendarRange />}>Choose Ticket Validity</Label>
      <SegmentedRadioGroup
        name="ticketValidity"
        options={options}
        value={ticketValidity}
        onChange={handleChange}
        currencyCode={currencyCode}
      />
      {blocked.length > 0 && (
        <p className="flex items-start gap-1.5 text-xs leading-5 text-amber-800">
          <TriangleAlert size={14} className="mt-0.75 shrink-0" />
          <span>You fly in {daysToDeparture} day{daysToDeparture === 1 ? '' : 's'}, so the{' '}
          {blocked.map((o) => o.label).join(' and ')} option
          {blocked.length === 1 ? '' : 's'} would outlast your flight and{' '}
          {blocked.length === 1 ? 'is' : 'are'} not available.</span>
        </p>
      )}
      {shortNotice && (
        <p className="flex items-start gap-1.5 text-xs leading-5 text-amber-800">
          <TriangleAlert size={14} className="mt-0.75 shrink-0" />
          <span>
            Your departure is within 30 days, so we cannot guarantee a 14 day reservation on this
            flight. We will book the best option available for the validity you choose.
          </span>
        </p>
      )}
    </FormItem>
  );
}

function DeliveryOption({ name, checked, onChange, icon, title, text, children }) {
  return (
    <label
      className={`flex flex-col gap-2 rounded-xl border-2 p-3.5 cursor-pointer transition-colors ${
        checked ? 'border-primary-500 bg-primary-50' : 'border-gray-200 bg-white hover:border-gray-300'
      }`}
    >
      <span className="flex items-start gap-3">
        <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
        <span
          className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border-2 ${
            checked ? 'border-primary-600' : 'border-gray-300'
          }`}
        >
          {checked && <span className="h-2 w-2 rounded-full bg-primary-600" />}
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="flex items-center gap-1.5 text-[15px] font-semibold text-gray-900">
            <span className="text-primary-600 [&>svg]:size-4">{icon}</span>
            {title}
          </span>
          <span className="text-[13px] leading-5 text-gray-600">{text}</span>
        </span>
      </span>
      {checked && children}
    </label>
  );
}

function validityWindow({ receiveNow, deliveryDate, ticketValidity, departureDate }) {
  const start = receiveNow ? todayDateOnlyDubai() : deliveryDate;
  const days = validityDays(ticketValidity);
  if (!start || !days) return null;
  const fullEnd = addDaysDateOnly(start, days);
  const coversFlight = departureDate ? compareDateOnly(departureDate, fullEnd) <= 0 : null;
  const end = coversFlight ? departureDate : fullEnd;
  return { start, end, coversFlight };
}

function TicketDelivery({
  receiveNow,
  deliveryDate,
  setReceiveNow,
  setDeliveryDate,
  departureDate,
  ticketValidity,
  error,
}) {
  const window = validityWindow({ receiveNow, deliveryDate, ticketValidity, departureDate });
  const days = validityDays(ticketValidity);

  function chooseLater() {
    setReceiveNow(false);
    if (deliveryDate || !departureDate || !days) return;
    const latestStart = addDaysDateOnly(departureDate, -days);
    const today = todayDateOnlyDubai();
    setDeliveryDate(compareDateOnly(latestStart, today) > 0 ? latestStart : today);
  }

  return (
    <FormItem>
      <Label icon={<Send />}>Ticket Delivery</Label>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <DeliveryOption
          name="ticketDelivery"
          checked={receiveNow}
          onChange={() => setReceiveNow(true)}
          icon={<Zap />}
          title="Send it now"
          text="Arrives by email in minutes. Validity starts today."
        />
        <DeliveryOption
          name="ticketDelivery"
          checked={!receiveNow}
          onChange={chooseLater}
          icon={<CalendarClock />}
          title="Send it on a date"
          text="Pick when it should land. Validity starts that day."
        >
          <div data-error-key="deliveryDate" className="flex flex-col gap-1.5 pl-7.5">
            <DatePicker
              value={deliveryDate}
              onChange={setDeliveryDate}
              minDate={todayDateOnlyDubai()}
              maxDate={departureDate || undefined}
              placeholder="Select delivery date"
              error={error}
            />
            {error && <FieldError>{error}</FieldError>}
          </div>
        </DeliveryOption>
      </div>
      {window && (
        <p
          className={`flex items-start gap-1.5 text-xs leading-5 ${
            window.coversFlight === false ? 'text-amber-800' : 'text-green-700'
          }`}
        >
          {window.coversFlight === false ? (
            <TriangleAlert size={14} className="mt-0.75 shrink-0" />
          ) : (
            <CheckCircle2 size={14} className="mt-0.75 shrink-0" />
          )}
          <span>
            {window.coversFlight
              ? `Your ticket will be valid from ${formatDateShort(window.start)} until your flight on ${formatDateShort(window.end)}.`
              : window.coversFlight === false
                ? `Your ticket will be valid from ${formatDateShort(window.start)} to ${formatDateShort(window.end)}, which ends before your ${formatDateShort(departureDate)} flight.`
                : `Your ticket will be valid from ${formatDateShort(window.start)} to ${formatDateShort(window.end)}.`}
          </span>
        </p>
      )}
    </FormItem>
  );
}

function Message({ message, setMessage }) {
  return (
    <FormItem>
      <Label optional icon={<MessageSquareText />}>Special Requests</Label>
      <TextArea value={message} onChange={(e) => setMessage(e.target.value)} />
    </FormItem>
  );
}
