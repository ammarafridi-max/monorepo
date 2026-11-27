'use client';

import { Fragment, useContext, useRef, useState } from 'react';
import { FaInfo } from 'react-icons/fa';
import { useRouter } from 'next/navigation';
import { Tooltip } from 'react-tooltip';
import { InsuranceContext } from '../../../contexts/InsuranceContext.js';
import { useLocalStorage } from '../../../hooks/general/useLocalStorage.js';
import { pixelLead } from '../../../utils/pixel';
import { trackQuoteStarted } from '../../../utils/analytics';
import DatePicker from '../../form-elements/v1/DatePicker.js';
import Counter from '../../form-elements/v1/Counter';
import FieldError from '../../form-elements/v2/FieldError';
import { compareDateOnly, todayDateOnly } from '../../../utils/dates';

const REGION_TOOLTIP =
  "This is where you are travelling to, not where you live. Select the region your trip is going to.";

const CARD_CLASS =
  'm-0 py-7 px-4 md:p-6 rounded-2xl shadow-[0px_0px_10px_0px_rgba(0,0,0,0.1)] bg-white flex flex-col gap-4';

export default function TravelInsuranceForm({ card = true }) {
  const {
    REGIONS,
    ageCategories,
    journeyType,
    setJourneyType,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    maxStartDate,
    region,
    setRegion,
    group,
    quantity,
    handleQuantityChange,
    setSchemeId,
    setQuoteId,
  } = useContext(InsuranceContext);

  const router = useRouter();
  const { updateLocalStorage } = useLocalStorage();
  const [errors, setErrors] = useState({});

  const startDateRef = useRef(null);
  const endDateRef = useRef(null);
  const regionRef = useRef(null);
  const travellersRef = useRef(null);

  const totalTravellers =
    quantity.adults + quantity.children + quantity.seniors;

  const isMultiYear = journeyType === 'annual' || journeyType === 'biennial';

  function clearError(field) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const { [field]: _removed, ...rest } = prev;
      void _removed;
      return rest;
    });
  }

  function buildErrors() {
    const next = {};
    if (!startDate) next.startDate = 'Select the date your cover starts';
    if (!isMultiYear && !endDate)
      next.endDate = 'Select the date your cover ends';
    if (
      !isMultiYear &&
      startDate &&
      endDate &&
      compareDateOnly(endDate, startDate) < 0
    ) {
      next.endDate = 'Your end date cannot be before your start date';
    }
    if (!region?.id) next.region = 'Select the region you are travelling to';
    if (totalTravellers === 0) next.travellers = 'Add at least one traveller';
    return next;
  }

  function focusFirstError(next) {
    const order = [
      ['startDate', startDateRef],
      ['endDate', endDateRef],
      ['region', regionRef],
      ['travellers', travellersRef],
    ];
    for (const [key, ref] of order) {
      if (next[key] && ref.current) {
        ref.current.focus();
        ref.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }
  }

  function handleJourneyType(value) {
    setJourneyType(value);
    if (value !== 'single') clearError('endDate');
  }

  function handleStartDate(value) {
    setStartDate(value);
    if (value && endDate && compareDateOnly(endDate, value) < 0) {
      clearError('endDate');
    }
    if (value) clearError('startDate');
  }

  function handleEndDate(value) {
    setEndDate(value);
    if (value) clearError('endDate');
  }

  function handleRegion(event) {
    const selected = REGIONS.find((item) => item.id === event.target.value);
    if (!selected) return;
    setRegion(selected);
    clearError('region');
  }

  function handleTravellers(field, delta) {
    handleQuantityChange(field, delta);
    clearError('travellers');
  }

  function handleSubmit(e) {
    e.preventDefault();

    const next = buildErrors();
    if (Object.keys(next).length > 0) {
      setErrors(next);
      focusFirstError(next);
      return;
    }
    setErrors({});

    setSchemeId(null);
    setQuoteId(null);

    updateLocalStorage('travelInsurance', {
      journeyType,
      startDate,
      endDate,
      region,
      group,
      quantity,
      schemeId: null,
      quoteId: null,
    });

    trackQuoteStarted({
      journeyType,
      startDate,
      endDate,
      region: region?.name,
      adults: quantity.adults,
      children: quantity.children,
      seniors: quantity.seniors,
    });

    pixelLead();

    router.push('/insurance-booking/quote');
  }

  const travellersMessage =
    errors.travellers ||
    (totalTravellers === 0 ? 'Add at least one traveller' : null);

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={card ? CARD_CLASS : 'flex flex-col gap-4'}
    >
      <div className="flex flex-col gap-1.5">
        <span className="sr-only" id="journeyType-label">
          Trip type
        </span>
        <div
          className="flex gap-2"
          role="radiogroup"
          aria-labelledby="journeyType-label"
        >
          {[
            { value: 'single', label: 'Single' },
            { value: 'annual', label: '1 Year' },
            { value: 'biennial', label: '2 Years' },
          ].map(({ value, label }) => (
            <label
              key={value}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl border text-sm font-semibold cursor-pointer transition-colors ${
                journeyType === value
                  ? 'bg-primary-50 text-primary-700 border-primary-300'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-primary-300'
              }`}
            >
              <input
                type="radio"
                name="journeyType"
                value={value}
                checked={journeyType === value}
                onChange={() => handleJourneyType(value)}
                className="sr-only"
              />
              {label}
            </label>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5">
          <label htmlFor="region" className="text-xs text-gray-500 font-medium">
            Destination
          </label>
          <button
            type="button"
            data-tooltip-id="region-tooltip"
            data-tooltip-content={REGION_TOOLTIP}
            aria-label={REGION_TOOLTIP}
            className="w-4 h-4 rounded-full bg-gray-200 hover:bg-gray-300 flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <FaInfo className="text-gray-500" style={{ fontSize: '8px' }} />
          </button>
          <Tooltip
            id="region-tooltip"
            place="top"
            openOnClick
            style={{
              maxWidth: '220px',
              fontSize: '12px',
              lineHeight: '1.5',
              borderRadius: '8px',
            }}
          />
        </div>
        <select
          id="region"
          ref={regionRef}
          value={region?.id || ''}
          onChange={handleRegion}
          aria-invalid={errors.region ? 'true' : undefined}
          aria-describedby={errors.region ? 'region-error' : undefined}
          className={`border rounded-xl px-4 py-3 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white ${
            errors.region ? 'border-red-400' : 'border-gray-200'
          }`}
        >
          <option value="" disabled>
            Select a region…
          </option>
          {REGIONS.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        {errors.region ? (
          <FieldError id="region-error">{errors.region}</FieldError>
        ) : (
          region?.id && (
            <p className="text-xs text-gray-400 pl-1">{region.description}</p>
          )
        )}
      </div>

      <div
        className={`grid gap-3 ${isMultiYear ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}
      >
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-gray-500 font-medium">
            Start date
          </label>
          <DatePicker
            value={startDate}
            onChange={handleStartDate}
            placeholder="Select date"
            minDate={todayDateOnly()}
            maxDate={maxStartDate || undefined}
            error={errors.startDate}
            inputRef={startDateRef}
          />
          {errors.startDate && <FieldError>{errors.startDate}</FieldError>}
        </div>
        {!isMultiYear && (
          <div className="flex flex-col gap-1.5">
            <label className="text-xs text-gray-500 font-medium">
              End date
            </label>
            <DatePicker
              value={endDate}
              onChange={handleEndDate}
              placeholder="Select date"
              minDate={startDate || todayDateOnly()}
              markedDate={startDate}
              markedLabel="Start date"
              error={errors.endDate}
              inputRef={endDateRef}
            />
            {errors.endDate && <FieldError>{errors.endDate}</FieldError>}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs text-gray-500 font-medium">
          Travellers
          {totalTravellers > 0 && (
            <span className="ml-1 text-primary-600 font-semibold">
              ({totalTravellers})
            </span>
          )}
        </label>
        <div
          ref={travellersRef}
          tabIndex={-1}
          className="border border-gray-200 rounded-xl px-4 py-3 flex flex-col gap-3 focus:outline-none"
        >
          {ageCategories.map(({ label, ageRange, field }, i) => (
            <Fragment key={field}>
              {i > 0 && <div className="border-t border-gray-100" />}
              <Counter
                ageGroup={label}
                age={ageRange}
                value={quantity[field]}
                onSubtract={() => handleTravellers(field, -1)}
                onAdd={() => handleTravellers(field, 1)}
              />
            </Fragment>
          ))}
        </div>
        {travellersMessage && <FieldError>{travellersMessage}</FieldError>}
      </div>

      <p className="text-xs text-gray-500">
        By proceeding, you confirm that you are a resident or citizen of the
        UAE.
      </p>

      <button
        type="submit"
        className="w-full bg-primary-700 hover:bg-primary-800 text-white text-sm font-bold py-3.5 rounded-xl text-center transition-colors"
      >
        Get Quotes →
      </button>
    </form>
  );
}
