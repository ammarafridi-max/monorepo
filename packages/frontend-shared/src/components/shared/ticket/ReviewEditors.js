'use client';

import { useState } from 'react';
import { isEmail } from 'validator';
import { Check, Loader2, Pencil, X } from 'lucide-react';
import Input from '../../form-elements/v1/Input';
import Label from '../../form-elements/v1/Label';
import PhoneInput from '../../form-elements/v1/PhoneInput';
import SelectTitle from '../../form-elements/v1/SelectTitle';
import TextArea from '../../form-elements/v1/TextArea';
import DatePicker from '../../form-elements/v1/DatePicker';
import FieldError from '../../form-elements/v2/FieldError';
import { todayDateOnlyDubai, compareDateOnly } from '../../../utils/dates';

const FIELD_CLASS =
  'w-full bg-white text-sm text-gray-900 px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500';

export function EditActions({ editing, saving, onEdit, onCancel, onSave, formId }) {
  if (!editing) {
    return (
      <button
        type="button"
        onClick={onEdit}
        className="inline-flex items-center gap-1 text-xs font-medium text-primary-700 hover:text-primary-900 transition-colors cursor-pointer"
      >
        <Pencil size={12} strokeWidth={2.5} />
        Edit
      </button>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onCancel}
        disabled={saving}
        className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-50"
      >
        <X size={12} />
        Cancel
      </button>
      <button
        type="submit"
        form={formId}
        onClick={onSave}
        disabled={saving}
        className="inline-flex items-center gap-1 rounded-lg bg-primary-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-primary-800 transition-colors cursor-pointer disabled:opacity-50"
      >
        {saving ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} strokeWidth={3} />}
        Save
      </button>
    </div>
  );
}

export function bookingDraftFrom(ticket) {
  return {
    email: ticket?.email || '',
    phoneNumber: { code: ticket?.phoneNumber?.code || '', digits: ticket?.phoneNumber?.digits || '' },
    ticketValidity: ticket?.ticketValidity || '',
    immediate: ticket?.ticketDelivery?.immediate !== false,
    deliveryDate: ticket?.ticketDelivery?.deliveryDate || '',
    message: ticket?.message || '',
  };
}

export function validateBookingDraft(draft, departureDate) {
  const errors = {};
  if (!isEmail(String(draft.email || '').trim())) errors.email = 'Enter a valid email address';
  if (!String(draft.phoneNumber?.digits || '').trim()) errors.phone = 'Enter a phone number';
  if (!draft.ticketValidity) errors.ticketValidity = 'Choose a validity';
  if (!draft.immediate) {
    if (!draft.deliveryDate) errors.deliveryDate = 'Choose a delivery date';
    else if (departureDate && compareDateOnly(draft.deliveryDate, departureDate) > 0) {
      errors.deliveryDate = 'Delivery must be on or before your departure date';
    }
  }
  return errors;
}

export function BookingDetailsEditor({ draft, setDraft, errors, validityOptions, departureDate }) {
  const set = (field, value) => setDraft((prev) => ({ ...prev, [field]: value }));
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="review-email">Email</Label>
        <Input id="review-email" type="email" value={draft.email} onChange={(e) => set('email', e.target.value)} />
        {errors.email && <FieldError>{errors.email}</FieldError>}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="review-phone">Phone</Label>
        <PhoneInput value={draft.phoneNumber} onChange={(value) => set('phoneNumber', value)} inputId="review-phone" />
        {errors.phone && <FieldError>{errors.phone}</FieldError>}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="review-validity">Ticket Validity</Label>
        <select
          id="review-validity"
          value={draft.ticketValidity}
          onChange={(e) => set('ticketValidity', e.target.value)}
          className={FIELD_CLASS}
        >
          {validityOptions.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>
        {errors.ticketValidity && <FieldError>{errors.ticketValidity}</FieldError>}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>Delivery</Label>
        <div className="flex gap-2">
          {[
            ['now', 'Immediate', true],
            ['later', 'On a date', false],
          ].map(([key, label, immediate]) => (
            <label
              key={key}
              className={`flex-1 flex items-center justify-center py-2 px-3 rounded-xl border text-sm font-medium cursor-pointer transition-colors ${
                draft.immediate === immediate
                  ? 'bg-primary-50 text-primary-700 border-primary-300'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-primary-300'
              }`}
            >
              <input
                type="radio"
                name="review-delivery"
                checked={draft.immediate === immediate}
                onChange={() => set('immediate', immediate)}
                className="sr-only"
              />
              {label}
            </label>
          ))}
        </div>
        {!draft.immediate && (
          <>
            <DatePicker
              value={draft.deliveryDate}
              onChange={(date) => set('deliveryDate', date)}
              minDate={todayDateOnlyDubai()}
              maxDate={departureDate || undefined}
              placeholder="Select delivery date"
              error={errors.deliveryDate}
            />
            {errors.deliveryDate && <FieldError>{errors.deliveryDate}</FieldError>}
          </>
        )}
      </div>
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label optional htmlFor="review-message">Message</Label>
        <TextArea id="review-message" rows={3} value={draft.message} onChange={(e) => set('message', e.target.value)} />
      </div>
    </div>
  );
}

export function validatePassengers(passengers) {
  const errors = {};
  passengers.forEach((p, i) => {
    if (!p.title || !String(p.firstName || '').trim() || !String(p.lastName || '').trim()) {
      errors[i] = 'Enter a title, first name and last name';
    }
  });
  return errors;
}

export function PassengersEditor({ passengers, setPassengers, errors, labelFor }) {
  const update = (index, field, value) =>
    setPassengers((prev) => prev.map((p, i) => (i === index ? { ...p, [field]: value } : p)));

  return (
    <div className="flex flex-col gap-4">
      {passengers.map((p, index) => (
        <div key={index} className="flex flex-col gap-1.5">
          <Label>{labelFor(index)}</Label>
          <div className="flex gap-2.5">
            <SelectTitle
              ariaLabel={`${labelFor(index)} title`}
              value={p.title}
              onChange={(e) => update(index, 'title', e.target.value)}
            />
            <Input
              aria-label={`${labelFor(index)} first name`}
              autoComplete="given-name"
              placeholder="First Name"
              value={p.firstName || ''}
              onChange={(e) => update(index, 'firstName', e.target.value)}
            />
            <Input
              aria-label={`${labelFor(index)} last name`}
              autoComplete="family-name"
              placeholder="Last Name"
              value={p.lastName || ''}
              onChange={(e) => update(index, 'lastName', e.target.value)}
            />
          </div>
          {errors[index] && <FieldError>{errors[index]}</FieldError>}
        </div>
      ))}
    </div>
  );
}

export function useEditor() {
  const [editing, setEditing] = useState(false);
  const [errors, setErrors] = useState({});
  return { editing, setEditing, errors, setErrors };
}
